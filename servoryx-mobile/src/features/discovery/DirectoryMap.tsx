import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Linking, StyleSheet, View, useWindowDimensions } from 'react-native';
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  type CameraRef,
  type GeoJSONSourceProps,
  type GeoJSONSourceRef,
  type LngLat,
  type LngLatBounds,
} from '@maplibre/maplibre-react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { MapIcon, MaximizeIcon, XIcon } from '../../components/icons';
import { Sheet } from '../../components/Sheet';
import { LoadingState } from '../../components/States';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { DirectoryMarker } from './discoveryApi';
import { openMapCredits, openMapStyle } from './openMapStyle';

const pakistanBounds: LngLatBounds = [60.8, 23.5, 77.9, 37.4];
const overviewPadding = { top: 16, right: 16, bottom: 16, left: 16 };
const maxZoom = 17;
const streetZoom = 15;
const mapTimeout = 12000;
const clusterPageSize = 20;
const point = (marker: DirectoryMarker): LngLat => [
  marker.location.longitude,
  marker.location.latitude,
];

type Cluster = { id: number; count: number };
type SavedViewport = { scope: string; center: LngLat; zoom: number };
type Props = {
  scope: string;
  active: boolean;
  markers: DirectoryMarker[];
  complete: boolean;
  online: boolean;
  selected?: DirectoryMarker;
  focus: DirectoryMarker | undefined;
  onSelect: (branch: DirectoryMarker) => void;
  onClearSelection: () => void;
  onOpen: (branch: DirectoryMarker) => void;
  onReady: (ready: boolean) => void;
};

export function DirectoryMap(props: Props) {
  const { colors, radius, sizes, space, mode } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const viewport = useRef<SavedViewport>(undefined);
  const { online, onReady } = props;
  const fail = useCallback(() => setFailed(true), []);

  useEffect(() => {
    if (failed || !online) onReady(false);
  }, [failed, online, onReady]);

  if (failed || !props.online) {
    return (
      <View
        style={[
          styles.fallback,
          {
            backgroundColor: colors.primarySoft,
            borderRadius: radius.card,
            gap: space[12],
            padding: space[20],
          },
        ]}
      >
        <MapIcon
          color={colors.primary}
          size={sizes.avatar}
          accessible={false}
        />
        <AppText variant="subtitle" accessibilityRole="header">
          Map unavailable
        </AppText>
        {props.online ? (
          <Button
            label="Retry map"
            variant="secondary"
            onPress={() => setFailed(false)}
          />
        ) : (
          <AppText color="muted" style={styles.centered}>
            Reconnect to load the map.
          </AppText>
        )}
      </View>
    );
  }
  return (
    <DirectoryTileMap
      key={mode}
      {...props}
      viewport={viewport}
      onFailure={fail}
    />
  );
}

function DirectoryTileMap({
  scope,
  active,
  markers,
  complete,
  selected,
  focus,
  onSelect,
  onClearSelection,
  onOpen,
  onReady,
  onFailure,
  viewport,
}: Props & {
  onFailure: () => void;
  viewport: React.RefObject<SavedViewport | undefined>;
}) {
  const { colors, space, radius, mode, motion } = useAppTheme();
  const { width } = useWindowDimensions();
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : motion.normal;
  const camera = useRef<CameraRef>(null);
  const source = useRef<GeoJSONSourceRef>(null);
  const [initialViewport] = useState(() =>
    viewport.current?.scope === scope ? viewport.current : undefined,
  );
  const zoom = useRef(initialViewport?.zoom ?? 0);
  const interacted = useRef(Boolean(initialViewport));
  const fitted = useRef(initialViewport?.scope);
  const lastScope = useRef(scope);
  const needsRestore = useRef(false);
  const clusterRequest = useRef(0);
  const [ready, setReady] = useState(false);
  const [cluster, setCluster] = useState<Cluster>();
  const [leaves, setLeaves] = useState<DirectoryMarker[]>([]);
  const [leavesRead, setLeavesRead] = useState(0);
  const [leavesLoading, setLeavesLoading] = useState(false);
  const [leavesFailed, setLeavesFailed] = useState(false);

  const markersById = useMemo(
    () => new globalThis.Map(markers.map(branch => [branch.id, branch])),
    [markers],
  );
  const data = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: markers.map(branch => ({
        type: 'Feature' as const,
        id: branch.id,
        geometry: { type: 'Point' as const, coordinates: point(branch) },
        properties: { branchId: branch.id },
      })),
    }),
    [markers],
  );

  const fit = useCallback(() => {
    if (!markers.length) {
      camera.current?.fitBounds(pakistanBounds, {
        padding: overviewPadding,
        duration,
      });
      return;
    }
    let [west, south] = point(markers[0]);
    let east = west;
    let north = south;
    for (const marker of markers) {
      const [longitude, latitude] = point(marker);
      west = Math.min(west, longitude);
      east = Math.max(east, longitude);
      south = Math.min(south, latitude);
      north = Math.max(north, latitude);
    }
    if (east === west && north === south) {
      camera.current?.easeTo({
        center: [west, south],
        zoom: streetZoom,
        duration,
      });
      return;
    }
    camera.current?.fitBounds([west, south, east, north], {
      padding: { top: 58, right: 38, bottom: 42, left: 38 },
      duration,
    });
  }, [duration, markers]);

  useEffect(() => {
    if (lastScope.current === scope) return;
    lastScope.current = scope;
    interacted.current = false;
    fitted.current = undefined;
  }, [scope]);

  useEffect(() => {
    if (
      !active ||
      !ready ||
      !complete ||
      interacted.current ||
      fitted.current === scope
    )
      return;
    fitted.current = scope;
    fit();
  }, [active, complete, fit, ready, scope]);

  useEffect(() => {
    if (!ready || !focus) return;
    interacted.current = true;
    camera.current?.easeTo({
      center: point(focus),
      zoom: streetZoom,
      duration,
    });
  }, [duration, focus, ready]);

  useEffect(() => {
    if (!active) {
      needsRestore.current = true;
      return;
    }
    if (!ready || !needsRestore.current) return;
    needsRestore.current = false;
    const last = viewport.current;
    if (last?.scope === scope)
      camera.current?.jumpTo({ center: last.center, zoom: last.zoom });
  }, [active, ready, scope, viewport]);

  useEffect(() => {
    onReady(ready);
    return () => onReady(false);
  }, [onReady, ready]);

  useEffect(() => {
    if (ready || !active) return;
    const timeout = setTimeout(onFailure, mapTimeout);
    return () => clearTimeout(timeout);
  }, [active, onFailure, ready]);

  const invalidateCluster = useCallback(() => {
    clusterRequest.current++;
  }, []);
  const closeCluster = useCallback(() => {
    invalidateCluster();
    setCluster(undefined);
    setLeaves([]);
    setLeavesRead(0);
    setLeavesLoading(false);
    setLeavesFailed(false);
  }, [invalidateCluster]);

  useEffect(() => {
    closeCluster();
    return invalidateCluster;
  }, [closeCluster, data, invalidateCluster, scope]);

  async function loadLeaves(group: Cluster, offset: number, request: number) {
    const current = source.current;
    if (!current) return;
    setLeavesLoading(true);
    setLeavesFailed(false);
    try {
      const page = await current.getClusterLeaves(
        group.id,
        clusterPageSize,
        offset,
      );
      if (request !== clusterRequest.current) return;
      const branches = page.flatMap(feature => {
        const branch = markersById.get(feature.properties?.branchId);
        return branch ? [branch] : [];
      });
      setLeaves(previous => [...previous, ...branches]);
      setLeavesRead(page.length ? offset + page.length : group.count);
    } catch {
      if (request === clusterRequest.current) setLeavesFailed(true);
    } finally {
      if (request === clusterRequest.current) setLeavesLoading(false);
    }
  }

  const onPinPress: NonNullable<
    GeoJSONSourceProps['onPress']
  > = async event => {
    const feature = event.nativeEvent.features[0];
    if (!feature) return;
    event.stopPropagation();
    interacted.current = true;
    closeCluster();
    const branch = markersById.get(feature.properties?.branchId);
    if (branch) {
      onSelect(branch);
      return;
    }
    const current = source.current;
    const id = feature.properties?.cluster_id;
    const count = feature.properties?.point_count;
    if (
      !current ||
      typeof id !== 'number' ||
      typeof count !== 'number' ||
      feature.geometry.type !== 'Point'
    )
      return;

    const request = clusterRequest.current;
    const [longitude, latitude] = feature.geometry.coordinates;
    try {
      const expansion = await current.getClusterExpansionZoom(id);
      if (request !== clusterRequest.current) return;
      if (expansion > zoom.current && expansion <= maxZoom) {
        camera.current?.easeTo({
          center: [longitude, latitude],
          zoom: expansion,
          duration,
        });
        return;
      }
    } catch {
      if (request !== clusterRequest.current) return;
    }
    const group = { id, count };
    setCluster(group);
    await loadLeaves(group, 0, request);
  };

  const highlight: ['==', ['get', string], string] = [
    '==',
    ['get', 'branchId'],
    selected?.id ?? '',
  ];
  const viewportHeight = Math.min(space[40] * 7, width * 0.7);
  return (
    <View
      style={[
        styles.card,
        {
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <View
        style={[
          styles.viewport,
          { height: viewportHeight, backgroundColor: colors.primarySoft },
        ]}
      >
        <Map
          testID="directory-osm-map"
          style={StyleSheet.absoluteFill}
          mapStyle={mode === 'dark' ? openMapStyle.dark : openMapStyle.street}
          androidView="texture"
          attribution={false}
          logo={false}
          touchRotate={false}
          touchPitch={false}
          onDidFinishRenderingMapFully={() => setReady(true)}
          onDidFailLoadingMap={() => {
            if (active) onFailure();
          }}
          onRegionWillChange={({ nativeEvent }) => {
            if (nativeEvent.userInteraction) interacted.current = true;
          }}
          onRegionDidChange={({ nativeEvent }) => {
            zoom.current = nativeEvent.zoom;
            if (
              active &&
              !needsRestore.current &&
              (interacted.current || fitted.current === scope)
            ) {
              viewport.current = {
                scope,
                center: nativeEvent.center,
                zoom: nativeEvent.zoom,
              };
            }
          }}
          onPress={() => {
            closeCluster();
            onClearSelection();
          }}
        >
          <Camera
            ref={camera}
            maxZoom={maxZoom}
            initialViewState={
              initialViewport ?? {
                bounds: pakistanBounds,
                padding: overviewPadding,
              }
            }
          />
          <GeoJSONSource
            id="directory-branches"
            testID="directory-marker-source"
            ref={source}
            data={data}
            cluster
            clusterRadius={40}
            clusterMaxZoom={maxZoom}
            onPress={onPinPress}
          >
            <Layer
              id="directory-clusters"
              type="circle"
              filter={['has', 'point_count']}
              paint={{
                'circle-radius': 17,
                'circle-color': colors.primary,
                'circle-stroke-width': 2,
                'circle-stroke-color': colors.surface,
              }}
            />
            <Layer
              id="directory-cluster-count"
              type="symbol"
              filter={['has', 'point_count']}
              layout={{
                'text-field': ['get', 'point_count_abbreviated'],
                'text-size': 13,
                'text-font': ['Noto Sans Regular'],
                'text-allow-overlap': true,
              }}
              paint={{ 'text-color': colors.onPrimary }}
            />
            <Layer
              id="directory-pin"
              type="circle"
              filter={['!', ['has', 'point_count']]}
              paint={{
                'circle-radius': ['case', highlight, 13, 10],
                'circle-color': colors.primary,
                'circle-stroke-width': 2,
                'circle-stroke-color': [
                  'case',
                  highlight,
                  colors.accent,
                  colors.surface,
                ],
              }}
            />
            <Layer
              id="directory-pin-dot"
              type="circle"
              filter={['!', ['has', 'point_count']]}
              paint={{ 'circle-radius': 3, 'circle-color': colors.onPrimary }}
            />
          </GeoJSONSource>
        </Map>
        {!ready ? (
          <View
            style={[styles.loading, { backgroundColor: colors.primarySoft }]}
            pointerEvents="none"
          >
            <LoadingState label="Loading map" />
          </View>
        ) : markers.length ? (
          <View
            style={[
              styles.fit,
              {
                top: space[8],
                right: space[8],
                backgroundColor: colors.surface,
                borderRadius: radius.control,
              },
            ]}
          >
            <IconButton
              icon={MaximizeIcon}
              label="Fit branch locations"
              onPress={() => {
                interacted.current = true;
                closeCluster();
                fit();
              }}
            />
          </View>
        ) : null}
      </View>
      {ready ? (
        <View
          style={[
            styles.credits,
            {
              columnGap: space[8],
              paddingHorizontal: space[8],
              paddingVertical: space[4],
            },
          ]}
        >
          {openMapCredits.map(([label, url]) => (
            <AppText
              key={url}
              variant="label"
              color="muted"
              accessibilityRole="link"
              onPress={() => {
                Linking.openURL(url).catch(() => undefined);
              }}
            >
              {label}
            </AppText>
          ))}
        </View>
      ) : null}
      {selected && ready ? (
        <View
          style={[
            styles.preview,
            {
              padding: space[12],
              gap: space[8],
              borderColor: colors.border,
              backgroundColor: colors.primarySoft,
            },
          ]}
        >
          <View style={[styles.previewHeading, { gap: space[8] }]}>
            <View style={styles.identity}>
              <AppText
                variant="subtitle"
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
              >
                {selected.name}
              </AppText>
              <AppText variant="meta" color="muted">
                {selected.companyName} · {selected.city}
              </AppText>
            </View>
            <IconButton
              label="Clear selected branch"
              icon={XIcon}
              onPress={onClearSelection}
            />
          </View>
          <Button label="View company" onPress={() => onOpen(selected)} />
        </View>
      ) : null}
      {cluster ? (
        <Sheet visible title="Branches at this location" onClose={closeCluster}>
          {leaves.map(branch => (
            <Button
              key={branch.id}
              label={branch.name}
              variant="secondary"
              onPress={() => {
                closeCluster();
                onSelect(branch);
              }}
            />
          ))}
          {leavesLoading ? (
            <LoadingState label="Loading grouped branches" />
          ) : null}
          {leavesFailed ? (
            <Button
              label="Retry grouped branches"
              variant="secondary"
              onPress={() => {
                loadLeaves(cluster, leavesRead, clusterRequest.current);
              }}
            />
          ) : !leavesLoading && leavesRead < cluster.count ? (
            <Button
              label="Load more grouped branches"
              variant="secondary"
              onPress={() => {
                loadLeaves(cluster, leavesRead, clusterRequest.current);
              }}
            />
          ) : null}
        </Sheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  viewport: { position: 'relative' },
  loading: { ...StyleSheet.absoluteFill, justifyContent: 'center' },
  fit: { position: 'absolute' },
  credits: { flexDirection: 'row', flexWrap: 'wrap' },
  preview: { borderTopWidth: StyleSheet.hairlineWidth },
  previewHeading: { flexDirection: 'row', alignItems: 'center' },
  identity: { flex: 1 },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
});
