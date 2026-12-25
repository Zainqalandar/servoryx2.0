import React, { useEffect, useState } from 'react';
import { Modal, StyleSheet, View } from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { Camera, Map, Marker } from '@maplibre/maplibre-react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MapPinIcon } from '../../components/icons';
import { BottomActionBar } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  UnavailableState,
} from '../../components/States';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { openMapStyle } from '../discovery/openMapStyle';
import { BackHeader } from '../discovery/parts';
import { Stack } from './shared';

export type BranchCoordinates = { latitude: number; longitude: number };

type PinProps = {
  location?: BranchCoordinates;
  cityCenter?: BranchCoordinates | null;
  online: boolean;
  onChange: (value: BranchCoordinates) => void;
};

export function BranchMapPin({
  location,
  cityCenter,
  onChange,
  online,
  disabled,
}: PinProps & { disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const reducedMotion = useReducedMotion();
  const close = () => setOpen(false);
  return (
    <Stack>
      {location ? (
        <AppText variant="meta" color="muted">
          {'Pin set · ' +
            location.latitude.toFixed(5) +
            ', ' +
            location.longitude.toFixed(5)}
        </AppText>
      ) : null}
      <Button
        label={location ? 'Adjust map pin' : 'Set pin on map'}
        icon={MapPinIcon}
        variant="secondary"
        onPress={() => setOpen(true)}
        disabled={disabled || !online}
      />
      {open ? (
        <Modal
          animationType={reducedMotion ? 'none' : 'slide'}
          onRequestClose={close}
        >
          <SafeAreaProvider>
            <PinMap
              location={location}
              cityCenter={cityCenter}
              online={online}
              close={close}
              onChange={point => {
                onChange(point);
                close();
              }}
            />
          </SafeAreaProvider>
        </Modal>
      ) : null}
    </Stack>
  );
}

const pakistanCenter = { latitude: 30.4, longitude: 70.4 };

function PinMap({
  location,
  cityCenter,
  onChange,
  online,
  close,
}: PinProps & { close: () => void }) {
  const { colors, space, sizes } = useAppTheme();
  const insets = useSafeAreaInsets();
  const [point, setPoint] = useState(location);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const center = point ?? cityCenter ?? pakistanCenter;

  useEffect(() => {
    if (!online || ready || failed) return;
    const timer = setTimeout(() => setFailed(true), 12000);
    return () => clearTimeout(timer);
  }, [online, ready, failed]);

  return (
    <View style={[styles.flex, { backgroundColor: colors.canvas }]}>
      <View
        style={{
          gap: space[8],
          paddingTop: insets.top + space[12],
          paddingLeft: Math.max(insets.left, space[20]),
          paddingRight: Math.max(insets.right, space[20]),
          paddingBottom: space[12],
        }}
      >
        <BackHeader inline title="Branch map pin" onBack={close} />
        <AppText color="muted">Zoom in and tap the branch location.</AppText>
      </View>
      <View style={[styles.map, { backgroundColor: colors.primarySoft }]}>
        {!online ? (
          <UnavailableState
            title="Map offline"
            message="Reconnect or enter the coordinates on the branch form."
          />
        ) : failed ? (
          <ErrorState
            title="Could not load the map"
            message="Retry the map or enter the coordinates on the branch form."
            onRetry={() => {
              setReady(false);
              setFailed(false);
            }}
          />
        ) : (
          <>
            <Map
              testID="branch-pin-map"
              accessibilityLabel="Map for choosing the branch pin"
              style={StyleSheet.absoluteFill}
              mapStyle={openMapStyle.street}
              logo={false}
              androidView="texture"
              attributionPosition={{
                bottom: space[8],
                left: Math.max(insets.left, space[8]),
              }}
              onDidFinishRenderingMapFully={() => setReady(true)}
              onDidFailLoadingMap={() => setFailed(true)}
              onPress={event => {
                if (!ready) return;
                const [longitude, latitude] = event.nativeEvent.lngLat;
                setPoint({ latitude, longitude });
              }}
            >
              <Camera
                initialViewState={{
                  center: [center.longitude, center.latitude],
                  zoom: location ? 16 : cityCenter ? 12 : 5,
                }}
              />
              {point ? (
                <Marker
                  lngLat={[point.longitude, point.latitude]}
                  anchor="bottom"
                >
                  <MapPinIcon
                    size={sizes.control}
                    color={colors.primary}
                    fill={colors.surface}
                  />
                </Marker>
              ) : null}
            </Map>
            {!ready ? (
              <View pointerEvents="none">
                <LoadingState label="Loading pin map" />
              </View>
            ) : null}
          </>
        )}
      </View>
      <BottomActionBar>
        <Button
          label="Use this pin"
          disabled={!point || !ready || failed || !online}
          onPress={() => {
            if (point) onChange(point);
          }}
        />
      </BottomActionBar>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  map: { flex: 1, justifyContent: 'center' },
});
