import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import {
  Camera,
  Map,
  Marker,
  type CameraRef,
  type InitialViewState,
  type LngLat,
  type ViewState,
} from '@maplibre/maplibre-react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { LoadingState } from '../../components/States';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { MapUnavailable } from './BranchMap';
import type { CompanyBranch } from './discoveryApi';

const tileStyle = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
};
const mapTimeout = 12000;
const maximumZoom = 18;
const credits = [
  ['© OpenStreetMap contributors', 'https://www.openstreetmap.org/copyright'],
  ['OpenFreeMap', 'https://openfreemap.org/'],
  ['© OpenMapTiles', 'https://openmaptiles.org/'],
] as const;

function position({ location }: CompanyBranch): LngLat {
  return [location.longitude, location.latitude];
}

function fitBranches(items: CompanyBranch[]): InitialViewState {
  const points = items.map(position);
  const longitudes = points.map(([longitude]) => longitude);
  const latitudes = points.map(([, latitude]) => latitude);
  const west = Math.min(...longitudes);
  const east = Math.max(...longitudes);
  const south = Math.min(...latitudes);
  const north = Math.max(...latitudes);

  if (west === east && south === north) {
    return { center: [west, south], zoom: 13 };
  }
  return {
    bounds: [west, south, east, north],
    padding: { top: 36, right: 36, bottom: 36, left: 36 },
  };
}

function groupBranches(items: CompanyBranch[], view: ViewState | undefined) {
  if (!view?.bounds) return items.map(branch => [branch]);
  const [west, south, east, north] = view.bounds;
  const longitudeTolerance = Math.abs(east - west) / 12;
  const latitudeTolerance = Math.abs(north - south) / 12;
  const groups: CompanyBranch[][] = [];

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

type CompanyMapProps = {
  items: CompanyBranch[];
  selectedId: string;
  select: (id: string) => void;
  showList: () => void;
  online: boolean;
};

export function CompanyBranchMap({ online, ...props }: CompanyMapProps) {
  const { mode } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const onFailure = React.useCallback(() => setFailed(true), []);

  if (!online || failed || props.items.length === 0) {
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
      select={props.select}
      onFailure={onFailure}
    />
  );
}

function CompanyTileMap({
  items,
  selectedId,
  select,
  onFailure,
}: Pick<CompanyMapProps, 'items' | 'selectedId' | 'select'> & {
  onFailure: () => void;
}) {
  const { colors, mode, motion, radius, sizes, space } = useAppTheme();
  const reduced = useReducedMotion();
  const camera = useRef<CameraRef>(null);
  const framedItems = useRef(items);
  const [ready, setReady] = useState(false);
  const [view, setView] = useState<ViewState>();
  const [nearbyId, setNearbyId] = useState<string>();
  const viewport = useMemo(() => fitBranches(items), [items]);
  const groups = groupBranches(items, view);
  const nearby = groups.find(
    group => group.length > 1 && group[0].id === nearbyId,
  );
  const duration = reduced ? 0 : motion.quick;

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(onFailure, mapTimeout);
    return () => clearTimeout(timer);
  }, [onFailure, ready]);

  useEffect(() => {
    if (!ready || items === framedItems.current) return;
    framedItems.current = items;
    if ('bounds' in viewport && viewport.bounds) {
      camera.current?.fitBounds(viewport.bounds, {
        padding: viewport.padding,
        duration,
      });
    } else if ('center' in viewport && viewport.center) {
      camera.current?.easeTo({
        center: viewport.center,
        zoom: viewport.zoom,
        duration,
      });
    }
  }, [duration, items, ready, viewport]);

  function selectBranch(id: string) {
    setNearbyId(undefined);
    select(id);
  }

  function zoom(delta: number) {
    if (!view) return;
    const next = Math.min(maximumZoom, Math.max(0, view.zoom + delta));
    camera.current?.zoomTo(next, { duration });
  }

  return (
    <View style={{ gap: space[8] }}>
      <View
        style={[
          styles.map,
          { borderRadius: radius.card, backgroundColor: colors.primarySoft },
        ]}
      >
        <View style={styles.viewport}>
          <Map
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Map of saved branch locations"
            testID="company-osm-map"
            mapStyle={tileStyle[mode]}
            androidView="texture"
            attribution={false}
            logo={false}
            onDidFinishRenderingMapFully={() => setReady(true)}
            onDidFailLoadingMap={onFailure}
            onRegionDidChange={({ nativeEvent }) => {
              if (nativeEvent.bounds && Number.isFinite(nativeEvent.zoom)) {
                setView(nativeEvent);
              }
              setNearbyId(undefined);
            }}
          >
            <Camera
              ref={camera}
              initialViewState={viewport}
              maxZoom={maximumZoom}
            />
            {groups.map(group => {
              const branch = group[0];
              const grouped = group.length > 1;
              const active = group.some(pin => pin.id === selectedId);
              const label = grouped
                ? `Show ${group.length} nearby branches`
                : `Select ${branch.name}`;
              return (
                <Marker
                  key={branch.id}
                  id={branch.id}
                  lngLat={position(branch)}
                  accessible
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  accessibilityState={{ selected: active }}
                  onPress={() =>
                    grouped ? setNearbyId(branch.id) : selectBranch(branch.id)
                  }
                >
                  <View
                    style={[
                      styles.target,
                      { minHeight: sizes.touch, minWidth: sizes.touch },
                    ]}
                  >
                    <View
                      style={[
                        styles.pin,
                        {
                          borderRadius: radius.pill,
                          borderColor: colors.surface,
                          backgroundColor: active ? colors.primary : colors.ink,
                          padding: grouped ? space[8] : space[4],
                          minWidth: grouped ? space[40] : undefined,
                        },
                      ]}
                    >
                      {grouped ? (
                        <AppText
                          variant="label"
                          color={active ? 'onPrimary' : 'surface'}
                        >
                          {group.length}
                        </AppText>
                      ) : null}
                    </View>
                  </View>
                </Marker>
              );
            })}
          </Map>
          {ready && view ? (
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
          {credits.map(([label, url]) => (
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
  viewport: {
    aspectRatio: 1.1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  target: { alignItems: 'center', justifyContent: 'center' },
  pin: { borderWidth: 2, alignItems: 'center' },
  zoom: { position: 'absolute' },
  credits: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
