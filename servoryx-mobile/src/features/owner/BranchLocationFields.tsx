import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Pressable,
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
import {
  CheckIcon,
  MapPinIcon,
  Building2Icon,
  PencilIcon,
} from '../../components/icons';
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
import { BranchHeader, BranchSheet, ui } from './BranchUI';
import { branchLocationKey } from './forms';
import { Stack } from './shared';

type LocationFieldsProps = {
  city: string;
  areas: string[];
  hasPin: boolean;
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
  hasPin,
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
  const [change, setChange] = useState<CityOption>();
  const close = () => setPicker(undefined);

  return (
    <Stack>
      <Stack>
        <AppText variant="label">City</AppText>
        <Button
          label={city || 'Choose a city'}
          accessibilityLabel={city ? 'City: ' + city : 'Choose a city'}
          icon={Building2Icon}
          variant="secondary"
          disabled={disabled || !online}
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
          icon={PencilIcon}
          variant="secondary"
          disabled={disabled || !city || !online}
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
                if (
                  city &&
                  branchLocationKey(city) !== branchLocationKey(option.name) &&
                  (hasPin || areas.length)
                )
                  setChange(option);
                else {
                  onCity(option);
                  close();
                }
              }}
              onAreas={values => {
                onAreas(values);
                close();
              }}
            />
            {change ? (
              <BranchSheet
                title={'Change city to ' + change.name + '?'}
                close={() => setChange(undefined)}
                actions={
                  <>
                    <Button
                      label="Change city"
                      disabled={!online}
                      onPress={() => {
                        onCity(change);
                        setChange(undefined);
                        close();
                      }}
                    />
                    <Button
                      label={'Keep ' + city}
                      variant="ghost"
                      onPress={() => setChange(undefined)}
                    />
                  </>
                }
              >
                <AppText color="muted">
                  This clears the coverage areas and map pin from your draft.
                  Check the street address before saving.
                </AppText>
              </BranchSheet>
            ) : null}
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
      <BranchHeader
        title={showAreas ? 'Coverage areas' : 'Choose city'}
        back={close}
      />
      <View
        style={[
          styles.content,
          styles.flex,
          {
            maxWidth: sizes.content,
            gap: space[12],
            paddingTop: space[16],
            paddingLeft: Math.max(insets.left, space[20]),
            paddingRight: Math.max(insets.right, space[20]),
            paddingBottom: showAreas ? undefined : insets.bottom,
          },
        ]}
      >
        {showAreas ? (
          <AppText color="muted">
            {city} · {selected.length} of 50 selected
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
            data={online ? options : []}
            keyExtractor={option => option.key}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingBottom: space[12] }}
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
                ? selectedKeys.has(branchLocationKey(item.name))
                : cityKey === item.key;
              const optionCity = item.city;
              const title = optionCity
                ? item.name + ' · ' + optionCity.region
                : item.name;
              return (
                <Pressable
                  accessibilityRole={showAreas ? 'checkbox' : 'radio'}
                  accessibilityLabel={title}
                  accessibilityState={{
                    checked,
                    disabled: showAreas && !checked && selected.length >= 50,
                  }}
                  disabled={showAreas && !checked && selected.length >= 50}
                  style={({ pressed }) => [
                    ui.line,
                    {
                      gap: space[12],
                      minHeight: sizes.avatar,
                      padding: space[12],
                      backgroundColor: pressed
                        ? colors.primarySoft
                        : colors.surface,
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => {
                    if (optionCity) onCity(optionCity);
                    else
                      setSelected(current =>
                        current.some(
                          area =>
                            branchLocationKey(area) ===
                            branchLocationKey(item.name),
                        )
                          ? current.filter(
                              area =>
                                branchLocationKey(area) !==
                                branchLocationKey(item.name),
                            )
                          : current.length < 50
                          ? [...current, item.name]
                          : current,
                      );
                  }}
                >
                  {showAreas ? (
                    <View
                      style={[
                        ui.middle,
                        ui.outline,
                        {
                          width: sizes.icon,
                          height: sizes.icon,
                          borderRadius: space[4],
                          backgroundColor: checked
                            ? colors.primary
                            : colors.surface,

                          borderColor: checked
                            ? colors.primary
                            : colors.controlBorder,
                        },
                      ]}
                    >
                      {checked ? (
                        <CheckIcon size={space[16]} color={colors.onPrimary} />
                      ) : null}
                    </View>
                  ) : (
                    <MapPinIcon
                      color={checked ? colors.primary : colors.muted}
                      size={sizes.smallIcon}
                    />
                  )}
                  <AppText
                    style={[ui.flex, checked && ui.bold]}
                    color={checked ? 'primary' : 'ink'}
                  >
                    {title}
                  </AppText>
                  {!showAreas && checked ? (
                    <CheckIcon size={sizes.smallIcon} color={colors.primary} />
                  ) : null}
                </Pressable>
              );
            }}
          />
        )}
      </View>
      {showAreas ? (
        <BottomActionBar>
          <Button
            label={
              'Apply ' +
              selected.length +
              ' ' +
              (selected.length === 1 ? 'area' : 'areas')
            }
            accessibilityLabel="Apply coverage areas"
            disabled={!selected.length || !online}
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
