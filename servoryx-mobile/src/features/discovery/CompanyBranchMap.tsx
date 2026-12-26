import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Linking,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
  Marker,
  type CameraRef,
  type InitialViewState,
  type LngLat,
  type ViewState,
} from '@maplibre/maplibre-react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MapIcon, MapPinIcon, MaximizeIcon } from '../../components/icons';
import { LoadingState } from '../../components/States';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { CompanyBranch } from './discoveryApi';
import { openMapCredits, openMapStyle } from './openMapStyle';

const mapTimeout = 12000;
const maximumZoom = 18;
const neighborhoodZoom = 14;
const overviewZoom = 15;
type MapBranch = Pick<CompanyBranch, 'id' | 'name' | 'location'>;

function position({ location }: MapBranch): LngLat {
  return [location.longitude, location.latitude];
}

function pinLabel(name: string, count: number) {
  const characters = Array.from(name);
  const label =
    characters.length > 24
      ? characters.slice(0, 23).join('').trimEnd() + '…'
      : name;
  return count > 1 ? `${label} +${count - 1}` : label;
}

function fitBranches(items: MapBranch[], inset: number): InitialViewState {
  const points = items.map(position);
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  if (west === east && south === north) {
    return { center: [west, south], zoom: overviewZoom };
  }
  return {
    bounds: [west, south, east, north],
    padding: { top: inset, right: inset, bottom: inset, left: inset },
  };
}

function groupBranches(items: MapBranch[], view: ViewState | undefined) {
  if (!view?.bounds) return items.map(branch => [branch]);
  const [west, south, east, north] = view.bounds;
  const longitudeTolerance = Math.abs(east - west) / 12;
  const latitudeTolerance = Math.abs(north - south) / 12;
  const groups: MapBranch[][] = [];

  for (const item of items) {
    const group = groups.find(([first]) => {
      const latitude = Math.abs(
        first.location.latitude - item.location.latitude,
      );
      const longitude = Math.abs(
        first.location.longitude - item.location.longitude,
      );
      return latitude <= latitudeTolerance && longitude <= longitudeTolerance;
    });
    if (group) group.push(item);
    else groups.push([item]);
  }
  return groups;
}

function frame(
  camera: CameraRef | null,
  viewport: InitialViewState,
  duration: number,
) {
  if ('bounds' in viewport && viewport.bounds) {
    camera?.fitBounds(viewport.bounds, {
      padding: viewport.padding,
      duration,
    });
  } else if ('center' in viewport && viewport.center) {
    camera?.easeTo({ center: viewport.center, zoom: viewport.zoom, duration });
  }
}

type CompanyMapProps = {
  items: MapBranch[];
  selectedId: string;
  focus?: Pick<MapBranch, 'id'>;
  onShowAll?: () => void;
  select: (id: string) => void;
  online: boolean;
  compact?: boolean;
  markerAction?: string;
};

export function CompanyBranchMap({ online, ...props }: CompanyMapProps) {
  const { colors, mode, sizes, space } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const onFailure = React.useCallback(() => setFailed(true), []);

  if (!online || failed || props.items.length === 0) {
    return (
      <Card style={{ padding: space[12], gap: space[8] }}>
        <View style={[styles.fallback, { gap: space[8] }]}>
          <MapIcon
            size={sizes.smallIcon}
            color={colors.muted}
            accessible={false}
          />
          <AppText variant="meta" color="muted" style={styles.fallbackText}>
            Map unavailable. Choose a branch below.
          </AppText>
        </View>
        {online && failed ? (
          <Button
            label="Retry map"
            variant="ghost"
            compact
            onPress={() => setFailed(false)}
          />
        ) : null}
      </Card>
    );
  }
  return <CompanyTileMap key={mode} {...props} onFailure={onFailure} />;
}

function CompanyTileMap({
  items,
  selectedId,
  focus,
  onShowAll,
  select,
  compact = false,
  markerAction,
  onFailure,
}: Omit<CompanyMapProps, 'online'> & {
  onFailure: () => void;
}) {
  const { colors, mode, motion, radius, sizes, space } = useAppTheme();
  const { fontScale } = useWindowDimensions();
  const reduced = useReducedMotion();
  const camera = useRef<CameraRef>(null);
  const [moved, setMoved] = useState(false);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewState>();
  const [nearbyId, setNearbyId] = useState<string>();
  const viewport = useMemo<InitialViewState>(() => {
    const focused = focus && items.find(item => item.id === focus.id);
    return focused
      ? { center: position(focused), zoom: neighborhoodZoom }
      : fitBranches(items, space[24]);
  }, [focus, items, space]);
  const initialView = useRef(viewport);
  const framed = useRef(viewport);
  const groups = useMemo(() => groupBranches(items, view), [items, view]);
  const labels = useMemo(
    () => ({
      type: 'FeatureCollection' as const,
      features: groups.map(group => {
        const branch = group.find(item => item.id === selectedId) ?? group[0];
        return {
          type: 'Feature' as const,
          geometry: { type: 'Point' as const, coordinates: position(branch) },
          properties: {
            markerId: group[0].id,
            name: pinLabel(branch.name, group.length),
            priority: branch.id === selectedId ? 0 : 1,
          },
        };
      }),
    }),
    [groups, selectedId],
  );
  const nearby = groups.find(
    group => group.length > 1 && group[0].id === nearbyId,
  );
  const duration = reduced ? 0 : motion.normal;

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(onFailure, mapTimeout);
    return () => clearTimeout(timer);
  }, [onFailure, ready]);

  useEffect(() => {
    if (!ready || framed.current === viewport) return;
    framed.current = viewport;
    setMoved(false);
    setNearbyId(undefined);
    frame(camera.current, viewport, duration);
  }, [duration, ready, viewport]);

  function selectBranch(id: string) {
    setNearbyId(undefined);
    select(id);
  }

  function openMarker(group: MapBranch[]) {
    const id = group[0].id;
    if (group.length > 1) setNearbyId(id);
    else selectBranch(id);
  }

  function showAllLocations() {
    setNearbyId(undefined);
    setMoved(false);
    if (focus && onShowAll) onShowAll();
    else frame(camera.current, viewport, duration);
  }

  return (
    <View style={{ gap: space[8] }}>
      <View
        style={[
          styles.map,
          { borderRadius: radius.card, backgroundColor: colors.primarySoft },
        ]}
      >
        <View
          style={[
            styles.viewport,
            compact && styles.compactViewport,
            { minHeight: sizes.touch * 2, maxHeight: sizes.avatar * 3 },
          ]}
        >
          <Map
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Map of saved branch locations"
            testID="company-osm-map"
            mapStyle={openMapStyle[mode]}
            androidView="texture"
            attribution={false}
            logo={false}
            touchRotate={false}
            touchPitch={false}
            dragPan={!compact && (moved || !!focus)}
            touchZoom={!compact}
            doubleTapZoom={!compact}
            doubleTapHoldZoom={!compact}
            onDidFinishRenderingMapFully={() => setReady(true)}
            onDidFailLoadingMap={onFailure}
            onRegionWillChange={({ nativeEvent }) => {
              if (nativeEvent.userInteraction) setMoved(true);
            }}
            onRegionDidChange={({ nativeEvent }) => {
              if (nativeEvent.bounds && Number.isFinite(nativeEvent.zoom)) {
                setView(nativeEvent);
              }
              setNearbyId(undefined);
            }}
          >
            <Camera
              ref={camera}
              initialViewState={initialView.current}
              maxZoom={maximumZoom}
            />
            {!compact ? (
              <GeoJSONSource
                id="company-branch-labels"
                data={labels}
                onPress={({ nativeEvent }) => {
                  const id = nativeEvent.features[0]?.properties?.markerId;
                  const group = groups.find(([first]) => first.id === id);
                  if (group) openMarker(group);
                }}
              >
                <Layer
                  id="company-branch-names"
                  type="symbol"
                  layout={{
                    'text-field': ['get', 'name'],
                    'text-font': ['Noto Sans Regular'],
                    'text-size': 12,
                    'text-variable-anchor': ['right', 'left', 'top', 'bottom'],
                    'text-radial-offset': 1.8,
                    'text-justify': 'auto',
                    'text-max-width': 10,
                    'text-allow-overlap': !!focus && !moved,
                    'symbol-sort-key': ['get', 'priority'],
                  }}
                  paint={{
                    'text-color': [
                      'case',
                      ['==', ['get', 'priority'], 0],
                      colors.primary,
                      colors.ink,
                    ],
                    'text-halo-color': colors.surface,
                    'text-halo-width': 2,
                  }}
                />
              </GeoJSONSource>
            ) : null}
            {groups.map(group => {
              const branch =
                group.find(pin => pin.id === selectedId) ?? group[0];
              const grouped = group.length > 1;
              const active = branch.id === selectedId;
              const label = grouped
                ? `Show ${group.length} nearby branches`
                : markerAction
                ? markerAction + ' ' + branch.name
                : compact
                ? `View services at ${branch.name}`
                : `Select ${branch.name} on map`;
              return (
                <Marker
                  key={branch.id}
                  id={branch.id}
                  lngLat={position(branch)}
                  offset={grouped ? undefined : [0, -space[12]]}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                  onPress={() => openMarker(group)}
                >
                  <View
                    style={[
                      styles.target,
                      { minHeight: sizes.touch, minWidth: sizes.touch },
                    ]}
                  >
                    {grouped ? (
                      <View
                        style={[
                          styles.pin,
                          {
                            borderRadius: radius.pill,
                            borderColor: colors.surface,
                            backgroundColor: active
                              ? colors.primary
                              : colors.ink,
                            padding: space[8],
                            minWidth: space[40],
                          },
                        ]}
                      >
                        <AppText
                          variant="label"
                          color={active ? 'onPrimary' : 'surface'}
                        >
                          {group.length}
                        </AppText>
                      </View>
                    ) : (
                      <MapPinIcon
                        size={space[24]}
                        color={colors.onPrimary}
                        fill={active || (compact && !markerAction) ? colors.primary : colors.muted}
                        accessible={false}
                      />
                    )}
                  </View>
                </Marker>
              );
            })}
          </Map>
          {!ready ? (
            <View pointerEvents="none">
              <LoadingState label="Loading map" />
            </View>
          ) : null}
          {!compact && ready && (moved || focus) ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Show all branch locations"
              onPress={showAllLocations}
              style={[
                styles.overview,
                {
                  right: space[8],
                  minHeight: sizes.touch,
                  minWidth: sizes.touch,
                },
              ]}
            >
              {({ pressed }) => (
                <View
                  style={[
                    styles.overviewPill,
                    {
                      gap: space[4],
                      paddingHorizontal: fontScale > 1.3 ? space[8] : space[12],
                      paddingVertical: space[8],
                      borderRadius: radius.pill,
                      borderColor: colors.border,
                      backgroundColor: pressed
                        ? colors.primarySoft
                        : colors.surface,
                    },
                  ]}
                >
                  <MaximizeIcon
                    size={space[16]}
                    color={colors.primary}
                    accessible={false}
                  />
                  {fontScale <= 1.3 ? (
                    <AppText variant="label" color="primary">
                      All locations
                    </AppText>
                  ) : null}
                </View>
              )}
            </Pressable>
          ) : null}
        </View>
        <View
          style={[
            styles.credits,
            {
              paddingHorizontal: space[8],
              paddingVertical: space[4],
              columnGap: space[8],
              backgroundColor: colors.surface,
            },
          ]}
        >
          {openMapCredits.map(([label, url]) => (
            <AppText
              key={url}
              variant="meta"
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
      </View>
      {nearby ? (
        <Card>
          <AppText variant="label">Nearby locations</AppText>
          {nearby.map(branch => (
            <Button
              key={branch.id}
              label={branch.name}
              variant="secondary"
              onPress={() => selectBranch(branch.id)}
            />
          ))}
        </Card>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden' },
  fallback: { flexDirection: 'row', alignItems: 'center' },
  fallbackText: { flex: 1 },
  viewport: {
    width: '100%',
    aspectRatio: 2.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactViewport: { aspectRatio: 3.5 },
  target: { alignItems: 'center', justifyContent: 'center' },
  pin: { borderWidth: 2, alignItems: 'center' },
  overview: {
    position: 'absolute',
    bottom: 0,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  overviewPill: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  credits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
