import React, { useEffect, useState } from 'react';
import { useIsFocused } from '@react-navigation/native';
import { useSession } from '../../services/session';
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
import { BranchHeader } from './BranchUI';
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
        <>
          <BranchMapPreview location={location} />
          <AppText variant="meta" color="muted">
            {'Pin set · ' +
              location.latitude.toFixed(5) +
              ', ' +
              location.longitude.toFixed(5)}
          </AppText>
        </>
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
      <BranchHeader title="Set map pin" back={close} />
      <View
        style={{
          gap: space[8],
          paddingTop: space[12],
          paddingLeft: Math.max(insets.left, space[20]),
          paddingRight: Math.max(insets.right, space[20]),
          paddingBottom: space[12],
        }}
      >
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
        {point ? (
          <AppText variant="meta" color="muted">
            {point.latitude.toFixed(5) + ', ' + point.longitude.toFixed(5)}
          </AppText>
        ) : null}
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
  clip: { overflow: 'hidden' },
  flex: { flex: 1 },
  map: { flex: 1, justifyContent: 'center' },
});

export function BranchMapPreview({
  location,
  expanded = false,
  open,
}: {
  location: BranchCoordinates;
  expanded?: boolean;
  open?: () => void;
}) {
  const online = useSession(state => state.online);
  const focused = useIsFocused();
  const { colors, space, sizes, mode, radius } = useAppTheme();
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const key = location.longitude + ',' + location.latitude;
  useEffect(() => {
    setFailed(false);
    setReady(false);
  }, [key, online, focused]);
  useEffect(() => {
    if (!ready && online && focused && !failed) {
      const timer = setTimeout(() => setFailed(true), 12000);
      return () => clearTimeout(timer);
    }
  }, [ready, online, focused, failed, key]);
  if (!online || failed)
    return (
      <View style={{ padding: space[12] }}>
        <AppText variant="meta" color="muted">
          {online ? 'Map unavailable' : 'Map offline'} · Saved pin
        </AppText>
        {failed && online ? (
          <Button
            compact
            variant="ghost"
            label="Retry map"
            onPress={() => {
              setReady(false);
              setFailed(false);
            }}
          />
        ) : null}
      </View>
    );
  return (
    <View
      style={[
        styles.clip,
        {
          height: expanded
            ? sizes.avatar * 6
            : open
            ? sizes.touch * 2
            : sizes.avatar * 3,
          backgroundColor: colors.primarySoft,
          borderRadius: open ? space[0] : radius.card,
        },
      ]}
    >
      {focused ? (
        <Map
          key={key}
          style={StyleSheet.absoluteFill}
          androidView="texture"
          mapStyle={openMapStyle[mode]}
          logo={false}
          attributionPosition={{ bottom: space[4], left: space[8] }}
          accessibilityLabel="Saved branch pin"
          dragPan={expanded}
          touchZoom={expanded}
          touchPitch={false}
          touchRotate={false}
          doubleTapZoom={expanded}
          doubleTapHoldZoom={expanded}
          onPress={open}
          onDidFinishRenderingMapFully={() => setReady(true)}
          onDidFailLoadingMap={() => setFailed(true)}
        >
          <Camera
            initialViewState={{
              center: [location.longitude, location.latitude],
              zoom: expanded ? 16 : 14,
            }}
          />
          <Marker
            lngLat={[location.longitude, location.latitude]}
            anchor="bottom"
          >
            <MapPinIcon
              size={space[32]}
              color={colors.surface}
              fill={colors.primary}
            />
          </Marker>
        </Map>
      ) : null}
    </View>
  );
}
