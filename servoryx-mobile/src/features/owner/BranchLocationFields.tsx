import React, { useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  View,
} from 'react-native';
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';
import { BottomActionBar } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { FilterChip } from '../../components/Surfaces';
import { SearchField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import {
  discoveryApi,
  type AreaOption,
  type CityOption,
} from '../discovery/discoveryApi';
import { BackHeader } from '../discovery/parts';
import { branchLocationKey } from './forms';
import { Stack } from './shared';

type LocationFieldsProps = {
  city: string;
  areas: string[];
  cityError?: string;
  areaError?: string;
  disabled: boolean;
  online: boolean;
  onCity: (city: CityOption) => void;
  onAreas: (areas: string[]) => void;
};

export function BranchLocationFields({
  city,
  areas,
  cityError,
  areaError,
  disabled,
  online,
  onCity,
  onAreas,
}: LocationFieldsProps) {
  const [picker, setPicker] = useState<'city' | 'areas'>();
  const reducedMotion = useReducedMotion();
  const { space } = useAppTheme();
  const close = () => setPicker(undefined);

  return (
    <Stack>
      <Stack>
        <AppText variant="label">City</AppText>
        <Button
          label={city || 'Choose a city'}
          accessibilityLabel={city ? 'City: ' + city : 'Choose a city'}
          icon={ChevronDownIcon}
          variant="secondary"
          disabled={disabled}
          onPress={() => setPicker('city')}
        />
        {cityError ? (
          <AppText accessibilityRole="alert" color="danger">
            {cityError}
          </AppText>
        ) : null}
      </Stack>
      <Stack>
        <AppText variant="label">Coverage areas</AppText>
        <Button
          label={areas.length ? 'Edit coverage areas' : 'Choose coverage areas'}
          icon={ChevronDownIcon}
          variant="secondary"
          disabled={disabled || !city}
          onPress={() => setPicker('areas')}
        />
        {!city ? (
          <AppText variant="meta" color="muted">
            Choose the city first.
          </AppText>
        ) : null}
        <View style={[styles.chips, { gap: space[8] }]}>
          {areas.map(area => (
            <FilterChip
              key={branchLocationKey(area)}
              label={area}
              selected
              disabled={disabled}
              onPress={() => onAreas(areas.filter(value => value !== area))}
            />
          ))}
        </View>
        {areaError ? (
          <AppText accessibilityRole="alert" color="danger">
            {areaError}
          </AppText>
        ) : null}
      </Stack>
      {picker ? (
        <Modal
          animationType={reducedMotion ? 'none' : 'slide'}
          onRequestClose={close}
        >
          <SafeAreaProvider>
            <LocationPicker
              city={city}
              showAreas={picker === 'areas'}
              areas={areas}
              online={online}
              close={close}
              onCity={option => {
                onCity(option);
                close();
              }}
              onAreas={values => {
                onAreas(values);
                close();
              }}
            />
          </SafeAreaProvider>
        </Modal>
      ) : null}
    </Stack>
  );
}

function LocationPicker({
  city,
  showAreas,
  areas,
  online,
  close,
  onCity,
  onAreas,
}: Pick<
  LocationFieldsProps,
  'city' | 'areas' | 'online' | 'onCity' | 'onAreas'
> & {
  showAreas: boolean;
  close: () => void;
}) {
  const [search, setSearch] = useState('');
  const [term, setTerm] = useState('');
  const [selected, setSelected] = useState(areas);
  const insets = useSafeAreaInsets();
  const { colors, space, sizes } = useAppTheme();
  const trimmed = search.trim();
  const waiting = trimmed !== term;
  useEffect(() => {
    const timer = setTimeout(() => setTerm(trimmed), 250);
    return () => clearTimeout(timer);
  }, [trimmed]);

  const cityKey = branchLocationKey(city).replaceAll(' ', '-');
  const cities = useQuery({
    queryKey: ['discovery', 'explore-cities', term],
    queryFn: ({ signal }) => discoveryApi.cities(term, signal),
    enabled: !showAreas && !waiting && online,
    staleTime: 5 * 60 * 1000,
  });
  const coverage = useQuery({
    queryKey: ['discovery', 'branch-coverage', cityKey, term],
    queryFn: ({ signal }) =>
      discoveryApi.branchCoverageAreas(cityKey, term, signal),
    enabled: showAreas && !waiting && online,
    staleTime: 5 * 60 * 1000,
  });
  const query = showAreas ? coverage : cities;
  const resource = showAreas ? 'coverage areas' : 'cities';
  const options: (AreaOption & { city?: CityOption })[] = showAreas
    ? coverage.data?.items ?? []
    : (cities.data?.items ?? []).map(option => ({ ...option, city: option }));
  const selectedKeys = new Set(selected.map(branchLocationKey));
  const unsupportedCity =
    showAreas && query.error instanceof ApiError && query.error.status === 400;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={[styles.flex, { backgroundColor: colors.canvas }]}
    >
      <View
        style={[
          styles.content,
          styles.flex,
          {
            maxWidth: sizes.content,
            gap: space[12],
            paddingTop: insets.top + space[16],
            paddingLeft: Math.max(insets.left, space[20]),
            paddingRight: Math.max(insets.right, space[20]),
            paddingBottom: showAreas ? undefined : insets.bottom,
          },
        ]}
      >
        <BackHeader
          inline
          title={showAreas ? 'Coverage areas' : 'Choose a city'}
          onBack={close}
        />
        {showAreas ? (
          <AppText color="muted">
            {city} · {selected.length} selected
          </AppText>
        ) : null}
        <SearchField
          label={showAreas ? 'Search coverage areas' : 'Search cities'}
          value={search}
          onChangeText={setSearch}
          maxLength={120}
          autoCorrect={false}
        />
        {!online ? <OfflineBanner /> : null}
        {online && (waiting || query.isPending) ? (
          <LoadingState label={'Loading ' + resource} />
        ) : online && unsupportedCity ? (
          <UnavailableState
            title="Choose a supported city"
            message="Go back and select the city from the list."
          />
        ) : online && query.isError ? (
          <ErrorState
            title={'Could not load ' + resource}
            message="Check your connection and try again."
            onRetry={() => {
              query.refetch();
            }}
          />
        ) : (
          <FlatList
            data={options}
            keyExtractor={option => option.key}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: space[8], paddingBottom: space[12] }}
            ListEmptyComponent={
              online ? (
                <AppText color="muted">
                  No {resource} match your search.
                </AppText>
              ) : undefined
            }
            ListFooterComponent={
              <Stack>
                {query.data?.truncated ? (
                  <AppText variant="meta" color="muted">
                    Search by name for more results.
                  </AppText>
                ) : null}
                {showAreas && coverage.data?.source === 'published' ? (
                  <AppText variant="meta" color="muted">
                    Areas from published branches in {city}.
                  </AppText>
                ) : null}
                {showAreas && coverage.data?.source === 'directory' ? (
                  <AppText
                    accessibilityRole="link"
                    variant="meta"
                    color="muted"
                    onPress={() => {
                      Linking.openURL('https://www.geonames.org/').catch(
                        () => undefined,
                      );
                    }}
                  >
                    Area data from GeoNames
                  </AppText>
                ) : null}
              </Stack>
            }
            renderItem={({ item }) => {
              const checked = showAreas
                ? selectedKeys.has(item.key)
                : cityKey === item.key;
              const optionCity = item.city;
              return (
                <FilterChip
                  label={
                    optionCity
                      ? item.name + ' · ' + optionCity.region
                      : item.name
                  }
                  selection={showAreas ? 'checkbox' : 'radio'}
                  selected={checked}
                  disabled={showAreas && !checked && selected.length >= 50}
                  onPress={() => {
                    if (optionCity) onCity(optionCity);
                    else
                      setSelected(current =>
                        current.some(
                          area => branchLocationKey(area) === item.key,
                        )
                          ? current.filter(
                              area => branchLocationKey(area) !== item.key,
                            )
                          : current.length < 50
                          ? [...current, item.name]
                          : current,
                      );
                  }}
                />
              );
            }}
          />
        )}
      </View>
      {showAreas ? (
        <BottomActionBar>
          <Button
            label="Apply coverage areas"
            onPress={() => onAreas(selected)}
          />
        </BottomActionBar>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: { width: '100%', alignSelf: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap' },
});
