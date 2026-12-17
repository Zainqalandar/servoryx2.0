import React, { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import MapView, { Marker, type LatLng } from 'react-native-maps';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MapPinIcon } from '../../components/icons';
import { LoadingState, UnavailableState } from '../../components/States';
import { publicConfig } from '../../config/publicConfig';
import { useAppTheme } from '../../theme/ThemeProvider';
import { Stack } from './shared';

export function BranchMapPin({
  location,
  onChange,
  online,
  disabled,
}: {
  location?: LatLng;
  onChange: (value: LatLng) => void;
  online: boolean;
  disabled: boolean;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Stack>
      <Button
        label={open ? 'Hide map' : 'Set pin on map'}
        icon={MapPinIcon}
        accessibilityState={{ expanded: open }}
        variant="secondary"
        onPress={() => setOpen(value => !value)}
        disabled={disabled}
      />
      {open ? (
        publicConfig.mapsAvailable && online ? (
          <PinMap location={location} onChange={onChange} disabled={disabled} />
        ) : (
          <UnavailableState
            title="Map unavailable"
            message="Enter the saved pin using latitude and longitude."
          />
        )
      ) : null}
    </Stack>
  );
}

function PinMap({
  location,
  onChange,
  disabled,
}: {
  location?: LatLng;
  onChange: (value: LatLng) => void;
  disabled: boolean;
}) {
  const { colors, radius } = useAppTheme();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (ready || failed) return;
    const timer = setTimeout(() => setFailed(true), 12000);
    return () => clearTimeout(timer);
  }, [attempt, failed, ready]);
  const region = location
    ? { ...location, latitudeDelta: 0.08, longitudeDelta: 0.08 }
    : { latitude: 0, longitude: 0, latitudeDelta: 70, longitudeDelta: 70 };
  if (failed)
    return (
      <Stack>
        <UnavailableState
          title="Map unavailable"
          message="Enter latitude and longitude or retry the map."
        />
        <Button
          label="Retry pin map"
          variant="secondary"
          onPress={() => {
            setAttempt(value => value + 1);
            setFailed(false);
          }}
        />
      </Stack>
    );
  return (
    <Stack>
      <AppText color="muted">
        Tap the map or drag the pin. You can also type the coordinates.
      </AppText>
      <View
        style={[
          styles.map,
          { borderRadius: radius.card, backgroundColor: colors.primarySoft },
        ]}
      >
        <MapView
          key={attempt}
          style={StyleSheet.absoluteFill}
          accessibilityLabel="Branch map pin editor"
          initialRegion={region}
          onMapReady={Platform.OS === 'ios' ? () => setReady(true) : undefined}
          onMapLoaded={
            Platform.OS === 'android' ? () => setReady(true) : undefined
          }
          toolbarEnabled={false}
          onPress={
            disabled || !ready
              ? undefined
              : event => onChange(event.nativeEvent.coordinate)
          }
        >
          {location ? (
            <Marker
              coordinate={location}
              title="Branch pin"
              draggable={!disabled && ready}
              onDragEnd={event => {
                if (!disabled) onChange(event.nativeEvent.coordinate);
              }}
            />
          ) : null}
        </MapView>
        {!ready ? (
          <View pointerEvents="none">
            <LoadingState label="Loading pin map" />
          </View>
        ) : null}
      </View>
    </Stack>
  );
}

const styles = StyleSheet.create({
  map: { aspectRatio: 1.2, overflow: 'hidden', justifyContent: 'center' },
});
