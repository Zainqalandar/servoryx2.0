import React, { useEffect, useRef, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { LocateFixedIcon, ListIcon, MapIcon } from '../../components/icons';
import { Card } from '../../components/Surfaces';
import { LoadingState } from '../../components/States';
import { publicConfig } from '../../config/publicConfig';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { PublicBranch } from './discoveryApi';
import { locateOnRequest } from './location';
import { BranchCard } from './parts';

const mapTimeout = 12000;
type MapBranch = Pick<PublicBranch, 'id' | 'name' | 'location'>;
const viewport = (location: PublicBranch['location']) => ({
  ...location,
  latitudeDelta: 0.07,
  longitudeDelta: 0.07,
});

function NativeMap({
  items,
  selectedId,
  select,
  onFailure,
  mapRef,
  onReady,
}: {
  items: MapBranch[];
  selectedId: string;
  select: (id: string) => void;
  onFailure: () => void;
  mapRef: React.RefObject<MapView | null>;
  onReady: () => void;
}) {
  const { colors, radius, motion, mode } = useAppTheme();
  const reduced = useReducedMotion();
  const [ready, setReady] = useState(false);
  const first = items[0]!;

  useEffect(() => {
    if (ready) return;
    const timer = setTimeout(onFailure, mapTimeout);
    return () => clearTimeout(timer);
  }, [ready, onFailure]);

  useEffect(() => {
    if (!ready) return;
    if (items.length === 1) {
      mapRef.current?.animateToRegion(
        viewport(first.location),
        reduced ? 0 : motion.quick,
      );
    } else {
      const padding = 36;
      mapRef.current?.fitToCoordinates(
        items.map(item => item.location),
        {
          edgePadding: {
            top: padding,
            right: padding,
            bottom: padding,
            left: padding,
          },
          animated: !reduced,
        },
      );
    }
  }, [first.location, items, mapRef, motion.quick, ready, reduced]);

  function readyMap() {
    setReady(true);
    onReady();
  }

  return (
    <View
      style={[
        styles.map,
        { borderRadius: radius.card, backgroundColor: colors.primarySoft },
      ]}
    >
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        accessibilityLabel="Map of saved branch locations"
        initialRegion={viewport(first.location)}
        userInterfaceStyle={mode}
        showsMyLocationButton={false}
        toolbarEnabled={false}
        onMapReady={Platform.OS === 'ios' ? readyMap : undefined}
        onMapLoaded={Platform.OS === 'android' ? readyMap : undefined}
      >
        {items.map(item => (
          <Marker
            key={item.id}
            coordinate={item.location}
            title={item.name}
            identifier={item.id}
            accessibilityRole="button"
            accessibilityLabel={`Select ${item.name}`}
            pinColor={item.id === selectedId ? colors.primary : colors.ink}
            onPress={() => select(item.id)}
          />
        ))}
      </MapView>
      {!ready ? (
        <View pointerEvents="none">
          <LoadingState label="Loading map" />
        </View>
      ) : null}
    </View>
  );
}

export function BranchMap({
  items,
  open,
  showList,
  online,
  companyFirst = false,
}: {
  items: PublicBranch[];
  open: (id: string) => void;
  showList: () => void;
  online: boolean;
  companyFirst?: boolean;
}) {
  if (!online || !publicConfig.mapsAvailable) {
    return <MapUnavailable showList={showList} />;
  }
  return (
    <ActiveBranchMap
      items={items}
      open={open}
      showList={showList}
      companyFirst={companyFirst}
    />
  );
}

export function MapUnavailable({
  showList,
  retry,
}: {
  showList: () => void;
  retry?: () => void;
}) {
  const { colors, sizes, space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <Card style={styles.unavailable}>
        <MapIcon
          color={colors.primary}
          size={sizes.avatar}
          accessible={false}
        />
        <AppText
          variant="section"
          accessibilityRole="header"
          style={styles.centeredText}
        >
          Map is unavailable
        </AppText>
        <AppText color="muted" style={styles.centeredText}>
          You can still open saved branches from the list.
        </AppText>
      </Card>
      {retry ? (
        <Button label="Retry map" variant="secondary" onPress={retry} />
      ) : null}
      <Button label="Show branch list" icon={ListIcon} onPress={showList} />
    </View>
  );
}

function ActiveBranchMap({
  items,
  open,
  showList,
  companyFirst,
}: {
  items: PublicBranch[];
  open: (id: string) => void;
  showList: () => void;
  companyFirst: boolean;
}) {
  const { space, motion } = useAppTheme();
  const reduced = useReducedMotion();
  const mapRef = useRef<MapView>(null);
  const [selectedId, setSelectedId] = useState(items[0].id);
  const [failure, setFailure] = useState(false);
  const [ready, setReady] = useState(false);
  const [locating, setLocating] = useState(false);
  const [locationError, setLocationError] = useState(false);
  const selected = items.find(item => item.id === selectedId) ?? items[0];

  const reportMapFailure = React.useCallback(() => {
    setFailure(true);
    setReady(false);
  }, []);

  async function useLocation() {
    setLocating(true);
    setLocationError(false);
    try {
      const location = await locateOnRequest();
      mapRef.current?.animateToRegion(
        viewport(location),
        reduced ? 0 : motion.normal,
      );
    } catch {
      setLocationError(true);
    } finally {
      setLocating(false);
    }
  }

  if (failure)
    return (
      <MapUnavailable showList={showList} retry={() => setFailure(false)} />
    );

  return (
    <View style={{ gap: space[12] }}>
      <View>
        <NativeMap
          items={items}
          selectedId={selected.id}
          select={setSelectedId}
          onFailure={reportMapFailure}
          onReady={() => setReady(true)}
          mapRef={mapRef}
        />
        <Button
          label="Use my location"
          variant="secondary"
          icon={LocateFixedIcon}
          disabled={!ready}
          loading={locating}
          onPress={useLocation}
          style={[styles.recenter, { top: space[12], right: space[12] }]}
        />
      </View>
      {locationError ? (
        <Card>
          <AppText accessibilityRole="alert" variant="subtitle">
            Location access unavailable
          </AppText>
          <AppText color="muted">
            Your search filters still apply. Use the saved pins or keep browsing
            the list.
          </AppText>
          <Button
            label="Show branch list"
            variant="secondary"
            onPress={showList}
          />
        </Card>
      ) : null}
      <BranchCard
        branch={selected}
        open={() => open(selected.id)}
        companyFirst={companyFirst}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  map: {
    aspectRatio: 1.05,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  recenter: { position: 'absolute', maxWidth: '90%' },
  unavailable: { alignItems: 'center' },
  centeredText: { textAlign: 'center' },
});
