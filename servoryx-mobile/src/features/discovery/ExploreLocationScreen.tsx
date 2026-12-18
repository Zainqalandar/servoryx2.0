import React, { useEffect, useState } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { usePreventRemove } from '@react-navigation/native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChevronDownIcon, MapPinIcon } from '../../components/icons';
import { BottomActionBar, KeyboardForm } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { discoveryApi, type AreaOption, type CityOption } from './discoveryApi';
import { useExplorePreference } from './explorePreference';
import type { ExploreStack } from './navigation';
import { BackHeader, RequestState } from './parts';

export function ExploreLocationScreen({
  navigation,
}: NativeStackScreenProps<ExploreStack, 'ExploreLocation'>) {
  const preference = useExplorePreference();
  const [city, setCity] = useState<CityOption>();
  const [area, setArea] = useState<AreaOption>();
  const [edited, setEdited] = useState(false);
  const selectedCity = edited ? city : preference.data?.city;
  const selectedArea = edited ? area : preference.data?.area;
  const [showAreas, setShowAreas] = useState(false);
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const online = useSession(state => state.online);
  const { colors, space, sizes, radius } = useAppTheme();
  const text = search.trim();
  const editingSearch = text !== term;

  useEffect(() => {
    const timer = setTimeout(() => setTerm(text), 250);
    return () => clearTimeout(timer);
  }, [text]);

  const cities = useQuery({
    queryKey: ['discovery', 'explore-cities', term],
    queryFn: ({ signal }) => discoveryApi.cities(term, signal),
    enabled: !showAreas && !editingSearch,
  });
  const areas = useQuery({
    queryKey: ['discovery', 'explore-areas', selectedCity?.key, term],
    queryFn: ({ signal }) =>
      discoveryApi.areas(selectedCity!.key, term, signal),
    enabled: showAreas && Boolean(selectedCity) && !editingSearch,
  });

  function openOptions(open: boolean) {
    Keyboard.dismiss();
    setShowAreas(open);
    setSearch('');
    setTerm('');
  }
  async function apply(useLocation = true) {
    if (saving || (useLocation && !selectedCity)) return;
    Keyboard.dismiss();
    setSaveFailed(false);
    setSaving(true);
    try {
      await preference.save(selectedCity && useLocation ? { city: selectedCity, area: selectedArea } : null);
      if (navigation.isFocused()) navigation.goBack();
    } catch {
      setSaveFailed(true);
      setSaving(false);
    }
  }
  const query = showAreas ? areas : cities;
  const showResults = !editingSearch && Boolean(query.data);
  const cityOptions = cities.data?.items ?? [];
  const visibleCities =
    !text &&
    selectedCity &&
    !cityOptions.some(option => option.key === selectedCity.key)
      ? [selectedCity, ...cityOptions]
      : cityOptions;
  usePreventRemove(showAreas, () => openOptions(false));

  return (
    <KeyboardForm
      bottomInset={false}
      style={{ gap: space[16] }}
      footer={
        !showAreas ? (
          <BottomActionBar>
            <Button
              label="Apply location"
              disabled={!selectedCity || Boolean(text)}
              loading={saving}
              onPress={() => apply()}
            />
          </BottomActionBar>
        ) : undefined
      }
    >
      <BackHeader
        title={showAreas ? 'Service area' : 'Choose city'}
        titleVariant="title"
        inline
        onBack={() => (showAreas ? openOptions(false) : navigation.goBack())}
      />
      <SearchField
        label={showAreas ? 'Search area' : 'Search city'}
        placeholder={showAreas ? 'Search area' : 'Search city'}
        hideLabel
        value={search}
        onChangeText={setSearch}
        onSubmitEditing={() => setTerm(text)}
        maxLength={120}
        autoCorrect={false}
      />
      {!online ? (
        <OfflineBanner message="Reconnect to find more locations." />
      ) : null}
      <RequestState
        label={showAreas ? 'service areas' : 'cities'}
        pending={online && (editingSearch || query.isPending) && !query.isError}
        error={editingSearch ? null : query.error}
        retry={() => query.refetch()}
      />
      {showAreas ? (
        <View
          accessibilityRole="radiogroup"
          style={[
            styles.options,
            { borderColor: colors.border, borderRadius: radius.card },
          ]}
        >
          <LocationRow
            name="All areas"
            selected={!selectedArea}
            onPress={() => {
              setEdited(true);
              setCity(selectedCity);
              setArea(undefined);
              openOptions(false);
            }}
          />
          {showResults
            ? areas.data?.items.map(option => (
                <LocationRow
                  key={option.key}
                  name={option.name}
                  selected={selectedArea?.key === option.key}
                  onPress={() => {
                    setEdited(true);
                    setCity(selectedCity);
                    setArea(option);
                    openOptions(false);
                  }}
                />
              ))
            : null}
        </View>
      ) : (
        <>
          {showResults && visibleCities.length ? (
            <View
              accessibilityRole="radiogroup"
              style={[
                styles.options,
                { borderColor: colors.border, borderRadius: radius.card },
              ]}
            >
              {visibleCities.map(option => (
                <LocationRow
                  key={option.key}
                  name={option.name}
                  region={option.region}
                  selected={selectedCity?.key === option.key}
                  onPress={() => {
                    Keyboard.dismiss();
                    setEdited(true);
                    setCity(option);
                    setArea(
                      selectedCity?.key === option.key
                        ? selectedArea
                        : undefined,
                    );
                    if (text) openOptions(false);
                  }}
                />
              ))}
            </View>
          ) : null}
          {selectedCity && !text ? (
            <View style={{ gap: space[8] }}>
              <View style={[styles.row, styles.spread, { gap: space[8] }]}>
                <AppText variant="section" accessibilityRole="header">
                  Service area
                </AppText>
                <AppText color="muted" variant="meta">
                  Optional
                </AppText>
              </View>
              <AppText color="muted" variant="meta">
                Filter by areas that branches serve.
              </AppText>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Service area, ${
                  selectedArea?.name ?? 'All areas'
                }`}
                onPress={() => openOptions(true)}
                style={[
                  styles.row,
                  styles.spread,
                  styles.outline,
                  {
                    minHeight: sizes.control,
                    padding: space[12],
                    borderColor: colors.controlBorder,
                    borderRadius: radius.control,
                    backgroundColor: colors.surface,
                  },
                ]}
              >
                <AppText style={styles.text}>
                  {selectedArea?.name ?? 'All areas'}
                </AppText>
                <ChevronDownIcon
                  size={sizes.smallIcon}
                  color={colors.ink}
                  accessible={false}
                />
              </Pressable>
            </View>
          ) : null}
        </>
      )}
      {showResults && !query.data?.items.length ? (
        <AppText accessibilityLiveRegion="polite" color="muted">
          {showAreas
            ? 'No matching service areas.'
            : 'No supported cities match your search.'}
        </AppText>
      ) : null}
      {showResults && query.data?.truncated ? (
        <AppText color="muted" variant="meta">
          {showAreas
            ? 'Search to find other service areas.'
            : 'Search to find another city.'}
        </AppText>
      ) : null}
      {saveFailed ? (
        <AppText accessibilityRole="alert" color="danger">
          Could not save your location. Try applying it again.
        </AppText>
      ) : null}
      {!showAreas && preference.data ? (
        <Button
          variant="secondary"
          label="Browse without a location"
          disabled={saving}
          onPress={() => apply(false)}
        />
      ) : null}
    </KeyboardForm>
  );
}

function LocationRow({
  name,
  region,
  selected,
  onPress,
}: {
  name: string;
  region?: string;
  selected: boolean;
  onPress: () => void;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={region ? `${name}, ${region}` : name}
      accessibilityState={{ checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: sizes.control,
          padding: space[12],
          gap: space[12],
          borderBottomWidth: StyleSheet.hairlineWidth,
          borderColor: colors.border,
          backgroundColor:
            selected || pressed ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      <MapPinIcon
        color={colors.primary}
        size={sizes.smallIcon}
        accessible={false}
      />
      <View style={styles.text}>
        <AppText variant="subtitle">{name}</AppText>
        {region ? (
          <AppText variant="meta" color="muted">
            {region}
          </AppText>
        ) : null}
      </View>
      <View
        style={[
          styles.radio,
          {
            borderRadius: radius.pill,
            borderColor: selected ? colors.primary : colors.controlBorder,
          },
        ]}
      >
        {selected ? (
          <View
            style={{
              width: space[8],
              height: space[8],
              backgroundColor: colors.primary,
              borderRadius: radius.pill,
            }}
          />
        ) : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  spread: { justifyContent: 'space-between' },
  text: { flex: 1 },
  options: { borderWidth: 1, overflow: 'hidden' },
  outline: { borderWidth: 1 },
  radio: {
    width: 20,
    height: 20,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
