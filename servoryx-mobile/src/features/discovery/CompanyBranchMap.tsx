import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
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
import { MapIcon, MapPinIcon } from '../../components/icons';
import { LoadingState } from '../../components/States';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { MapUnavailable } from './BranchMap';
import type { CompanyBranch } from './discoveryApi';
import { openMapCredits, openMapStyle } from './openMapStyle';

const mapTimeout = 12000;
const maximumZoom = 18;
const branchZoom = 15;
type MapBranch = Pick<CompanyBranch, 'id' | 'name' | 'location'>;

function position({ location }: MapBranch): LngLat {
  return [location.longitude, location.latitude];
}

function fitBranches(items: MapBranch[], inset?: number): InitialViewState {
  const points = items.map(position);
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  if (west === east && south === north) {
    return { center: [west, south], zoom: branchZoom };
  }
  return {
    bounds: [west, south, east, north],
    padding:
      inset === undefined
        ? { top: 72, right: 56, bottom: 48, left: 56 }
        : { top: inset, right: inset, bottom: inset, left: inset },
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

function branchLabel(group: MapBranch[], selectedId: string) {
  if (group.length <= 2) return group.map(branch => branch.name).join('\n');
  const featured = group.find(branch => branch.id === selectedId) ?? group[0];
  return `${featured.name}\n+${group.length - 1} nearby`;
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
  focusBranchId?: string;
  select: (id: string) => void;
  showList?: () => void;
  online: boolean;
  compact?: boolean;
};

export function CompanyBranchMap({ online, ...props }: CompanyMapProps) {
  const { colors, mode, sizes, space } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const onFailure = React.useCallback(() => setFailed(true), []);

  if (!online || failed || props.items.length === 0) {
    if (props.compact || !props.showList) {
      return (
        <Card style={{ padding: space[12], gap: space[8] }}>
          <View
            style={[styles.credits, { alignItems: 'center', gap: space[8] }]}
          >
            <MapIcon
              size={sizes.smallIcon}
              color={colors.muted}
              accessible={false}
            />
            <AppText variant="meta" color="muted" style={{ flex: 1 }}>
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
    return (
      <MapUnavailable
        showList={props.showList}
        retry={online && failed ? () => setFailed(false) : undefined}
      />
    );
  }
  return (
    <CompanyTileMap
      key={mode}
      items={props.items}
      selectedId={props.selectedId}
      focusBranchId={props.focusBranchId}
      select={props.select}
      compact={props.compact}
      onFailure={onFailure}
    />
  );
}

function CompanyTileMap({
  items,
  selectedId,
  focusBranchId,
  select,
  compact = false,
  onFailure,
}: Pick<
  CompanyMapProps,
  'items' | 'selectedId' | 'focusBranchId' | 'select' | 'compact'
> & {
  onFailure: () => void;
}) {
  const { colors, mode, motion, radius, sizes, space } = useAppTheme();
  const reduced = useReducedMotion();
  const camera = useRef<CameraRef>(null);
  const framedItems = useRef(items);
  const focusedBranch = items.find(item => item.id === focusBranchId);
  const followOverview = useRef(!focusedBranch);
  const zoomTarget = useRef<number | undefined>(undefined);
  const anchorZoomToBranch = useRef(true);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewState>();
  const [nearbyId, setNearbyId] = useState<string>();
  const overview = useMemo(
    () => fitBranches(items, compact ? space[24] : undefined),
    [compact, items, space],
  );
  const [initialView] = useState<InitialViewState>(() =>
    focusedBranch
      ? { center: position(focusedBranch), zoom: branchZoom }
      : overview,
  );
  const groups = groupBranches(items, view);
  const branchLabels = {
    type: 'FeatureCollection' as const,
    features: groups.map(group => ({
      type: 'Feature' as const,
      geometry: { type: 'Point' as const, coordinates: position(group[0]) },
      properties: {
        markerId: group[0].id,
        label: branchLabel(group, selectedId),
        priority: group.some(branch => branch.id === selectedId) ? 0 : 1,
      },
    })),
  };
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
    if (!ready || items === framedItems.current) return;
    framedItems.current = items;
    if (followOverview.current) {
      zoomTarget.current = undefined;
      frame(camera.current, overview, duration);
    }
  }, [duration, items, ready, overview]);

  function selectBranch(id: string) {
    setNearbyId(undefined);
    anchorZoomToBranch.current = true;
    select(id);
  }

  function openMarker(group: MapBranch[]) {
    const id = group[0].id;
    if (group.length > 1) setNearbyId(id);
    else selectBranch(id);
  }

  function zoom(delta: number) {
    if (!view) return;
    const current = zoomTarget.current ?? view.zoom;
    const next = Math.min(maximumZoom, Math.max(0, current + delta));
    if (next === current) return;
    zoomTarget.current = next;
    const selected = items.find(item => item.id === selectedId);
    if (delta > 0 && selected && anchorZoomToBranch.current) {
      camera.current?.easeTo({
        center: position(selected),
        zoom: next,
        duration,
      });
    } else {
      camera.current?.zoomTo(next, { duration });
    }
  }

  function showAllLocations() {
    followOverview.current = true;
    zoomTarget.current = undefined;
    anchorZoomToBranch.current = true;
    setNearbyId(undefined);
    frame(camera.current, overview, duration);
  }

  return (
    <View style={{ gap: space[8] }}>
      <View
        style={[
          styles.map,
          { borderRadius: radius.card, backgroundColor: colors.primarySoft },
        ]}
      >
        <View style={[styles.viewport, compact && styles.compactViewport]}>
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
            dragPan={!compact}
            touchZoom={!compact}
            doubleTapZoom={!compact}
            doubleTapHoldZoom={!compact}
            onDidFinishRenderingMapFully={() => setReady(true)}
            onDidFailLoadingMap={onFailure}
            onRegionWillChange={({ nativeEvent }) => {
              if (nativeEvent.userInteraction) {
                zoomTarget.current = undefined;
                anchorZoomToBranch.current = false;
              }
            }}
            onRegionDidChange={({ nativeEvent }) => {
              if (nativeEvent.bounds && Number.isFinite(nativeEvent.zoom)) {
                setView(nativeEvent);
                if (
                  zoomTarget.current !== undefined &&
                  Math.abs(zoomTarget.current - nativeEvent.zoom) < 0.05
                ) {
                  zoomTarget.current = undefined;
                }
              }
              setNearbyId(undefined);
            }}
          >
            <Camera
              ref={camera}
              initialViewState={initialView}
              maxZoom={maximumZoom}
            />
            {!compact ? (
              <GeoJSONSource
                id="company-branch-labels"
                data={branchLabels}
                onPress={({ nativeEvent }) => {
                  const id = nativeEvent.features[0]?.properties?.markerId;
                  const group = groups.find(([branch]) => branch.id === id);
                  if (group) openMarker(group);
                }}
              >
                <Layer
                  id="company-branch-text"
                  type="symbol"
                  layout={{
                    'text-field': ['get', 'label'],
                    'text-font': ['Noto Sans Regular'],
                    'text-size': 12,
                    'text-anchor': 'bottom',
                    'text-offset': [0, -2.1],
                    'text-max-width': 15,
                    'text-line-height': 1.15,
                    'text-allow-overlap': true,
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
              const branch = group[0];
              const grouped = group.length > 1;
              const active = group.some(pin => pin.id === selectedId);
              const label = grouped
                ? `Show ${group.length} nearby branches`
                : compact
                ? `View services at ${branch.name}`
                : `Select ${branch.name}`;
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
                        color={
                          active || compact ? colors.onPrimary : colors.ink
                        }
                        fill={
                          active || compact ? colors.primary : colors.surface
                        }
                        accessible={false}
                      />
                    )}
                  </View>
                </Marker>
              );
            })}
          </Map>
          {!compact && ready && view ? (
            <View
              style={[
                styles.zoom,
                { right: space[8], bottom: space[8], gap: space[4] },
              ]}
            >
              <Button
                label="+"
                accessibilityLabel="Zoom in"
                variant="secondary"
                disabled={view.zoom >= maximumZoom}
                onPress={() => zoom(1)}
              />
              <Button
                label="−"
                accessibilityLabel="Zoom out"
                variant="secondary"
                disabled={view.zoom <= 0}
                onPress={() => zoom(-1)}
              />
            </View>
          ) : null}
          {!ready ? (
            <View pointerEvents="none">
              <LoadingState label="Loading map" />
            </View>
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
      {!compact && ready && items.length > 1 ? (
        <View style={styles.overview}>
          <Button
            label="All locations"
            accessibilityLabel="Show all branch locations"
            variant="secondary"
            icon={MapIcon}
            onPress={showAllLocations}
          />
        </View>
      ) : null}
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
  viewport: {
    aspectRatio: 1.1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compactViewport: { aspectRatio: 3.5 },
  target: { alignItems: 'center', justifyContent: 'center' },
  pin: { borderWidth: 2, alignItems: 'center' },
  zoom: { position: 'absolute' },
  overview: { alignItems: 'flex-end' },
  credits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
