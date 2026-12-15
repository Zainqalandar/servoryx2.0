import React, { useMemo, useState } from 'react';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { BottomActionBar, KeyboardForm, Screen } from '../../components/Screen';
import { LoadingState, OfflineBanner } from '../../components/States';
import { TextField } from '../../components/TextField';
import {
  MapPinIcon,
  SearchIcon,
  SlidersHorizontalIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSession } from '../../services/session';
import { searchFilters, type SearchFilters } from './discoveryApi';
import { useDiscoveryFilters, type ExploreStack } from './navigation';
import {
  BackHeader,
  BranchCard,
  DiscoveryRow,
  isUnavailable,
  locationLabel,
  NoBranches,
  PageFooter,
  PublicList,
  RequestState,
  TypeChoices,
  typeLabels,
} from './parts';
import { useHighlights, useSearch } from './queries';
import { BranchMap } from './BranchMap';

const exploreHero = require('../../assets/explore-hero.webp');

function ExploreHero() {
  const { colors, radius, space } = useAppTheme();
  const [bounds, setBounds] = useState<{ width: number; height: number }>();
  return (
    <View
      onLayout={({
        nativeEvent: {
          layout: { width, height },
        },
      }) => setBounds({ width, height })}
      style={[
        styles.hero,
        {
          backgroundColor: colors.feature,
          borderRadius: radius.feature,
          padding: space[20],
        },
      ]}
    >
      {bounds ? (
        <Image
          source={exploreHero}
          style={[styles.heroImage, bounds]}
          resizeMode="cover"
          accessible={false}
        />
      ) : null}
      <AppText variant="display" color="onFeature" style={styles.heroTitle}>
        Find local services
      </AppText>
    </View>
  );
}

export function ExploreScreen({
  navigation,
}: NativeStackScreenProps<ExploreStack, 'Discovery'>) {
  const { colors, sizes, space } = useAppTheme();
  const { filters, selectFilters } = useDiscoveryFilters();
  const highlights = useHighlights(filters);
  const online = useSession(state => state.online);
  const displayLocation = [
    filters.serviceArea,
    filters.city || filters.countryCode,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <Screen bottomInset={false} style={{ gap: space[12] }}>
      <AppText variant="display" accessibilityRole="header">
        Explore
      </AppText>
      {!online ? <OfflineBanner /> : null}
      <DiscoveryRow
        title={displayLocation}
        label={`Choose search location, ${locationLabel(filters)}`}
        leading={
          <MapPinIcon
            color={colors.primary}
            size={sizes.smallIcon}
            accessible={false}
          />
        }
        onPress={() =>
          navigation.navigate('Filters', { editingResults: false })
        }
      />
      <ExploreHero />
      <TypeChoices
        value={filters.businessType}
        onChange={businessType => selectFilters({ ...filters, businessType })}
        showLabel={false}
      />
      <Button
        label="Search branches"
        icon={SearchIcon}
        onPress={() => navigation.navigate('Results', { filters })}
      />
      <AppText variant="section" accessibilityRole="header">
        {filters.serviceArea || filters.city
          ? `Branches serving ${filters.serviceArea || filters.city}`
          : 'Available branches'}
      </AppText>
      {highlights.data?.items.map(branch => (
        <BranchCard
          key={branch.id}
          branch={branch}
          companyFirst
          open={() =>
            navigation.push('CompanyProfile', {
              companyId: branch.company.id,
              selectedBranchId: branch.id,
              fromExplore: true,
            })
          }
        />
      ))}
      {!highlights.data?.items.length &&
      !highlights.isPending &&
      !highlights.isError ? (
        <NoBranches />
      ) : null}
      <RequestState
        pending={highlights.isPending && online}
        error={highlights.error}
        label="branch highlights"
        retry={() => {
          highlights.refetch();
        }}
      />
    </Screen>
  );
}

export function FiltersScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'Filters'>) {
  const { filters, selectFilters } = useDiscoveryFilters();
  const { space } = useAppTheme();
  const { control, handleSubmit } = useForm<SearchFilters>({
    defaultValues: filters,
    resolver: zodResolver(searchFilters),
  });
  const submit = handleSubmit(next => {
    selectFilters(next);
    if (route.params.editingResults)
      navigation.popTo('Results', { filters: next });
    else navigation.replace('Results', { filters: next });
  });

  return (
    <KeyboardForm
      bottomInset={false}
      style={{ gap: space[16] }}
      footer={
        <BottomActionBar bottomInset={false}>
          <Button
            label="Show branches"
            onPress={() => {
              submit();
            }}
          />
        </BottomActionBar>
      }
    >
      <BackHeader title="Search filters" onBack={navigation.goBack} />
      <Controller
        name="countryCode"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            label="Country code"
            hint="Two-letter code, for example PK or GB."
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={8}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        name="city"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            label="City"
            hint="Optional. Use the city name on the branch listing."
            placeholder="Karachi"
            maxLength={120}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        name="serviceArea"
        control={control}
        render={({ field, fieldState }) => (
          <TextField
            label="Service area"
            hint="Optional. Enter the coverage area name."
            placeholder="Clifton"
            maxLength={120}
            value={field.value}
            onChangeText={field.onChange}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
          />
        )}
      />
      <Controller
        name="businessType"
        control={control}
        render={({ field }) => (
          <TypeChoices value={field.value} onChange={field.onChange} />
        )}
      />
    </KeyboardForm>
  );
}

export function ResultsScreen(
  props: NativeStackScreenProps<ExploreStack, 'Results'>,
) {
  return (
    <Results key={JSON.stringify(props.route.params.filters)} {...props} />
  );
}

function Results({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'Results'>) {
  const filters = route.params.filters;
  const [view, setView] = useState<'list' | 'map'>('list');
  const query = useSearch(filters);
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const items = useMemo(
    () =>
      Array.from(
        new Map(
          query.data?.pages.flatMap(page =>
            page.items.map(branch => [branch.id, branch] as const),
          ),
        ).values(),
      ),
    [query.data],
  );
  const open = (branch: (typeof items)[number]) =>
    navigation.push('CompanyProfile', {
      companyId: branch.company.id,
      selectedBranchId: branch.id,
      fromExplore: true,
    });
  const editFilters = () =>
    navigation.push('Filters', { editingResults: true });
  const header = (
    <View style={{ gap: space[12] }}>
      <BackHeader title="Search results" onBack={navigation.goBack} />
      <AppText color="muted">
        {typeLabels[filters.businessType]} · {locationLabel(filters)}
      </AppText>
      {!query.isSuccess || items.length ? (
        <Button
          label="Edit filters"
          variant="secondary"
          icon={SlidersHorizontalIcon}
          onPress={editFilters}
        />
      ) : null}
      {!online ? <OfflineBanner /> : null}
      {items.length ? (
        <>
          <ResultViewControl selected={view} choose={setView} />
          <AppText variant="label" accessibilityLiveRegion="polite">
            {items.length} {items.length === 1 ? 'branch' : 'branches'} shown
          </AppText>
          {view === 'map' ? (
            <BranchMap
              items={items}
              open={branchId => {
                const branch = items.find(item => item.id === branchId);
                if (branch) open(branch);
              }}
              companyFirst
              showList={() => setView('list')}
              online={online}
            />
          ) : null}
        </>
      ) : null}
      {query.isError && items.length && !query.isFetchNextPageError ? (
        <RequestState
          pending={false}
          error={query.error}
          retry={() => {
            query.refetch();
          }}
          label="branches"
        />
      ) : null}
    </View>
  );

  return (
    <PublicList
      header={header}
      items={view === 'list' ? items : []}
      identify={item => item.id}
      render={({ item }) => (
        <BranchCard branch={item} open={() => open(item)} companyFirst />
      )}
      empty={
        !items.length ? (
          <>
            {query.isPending && online ? (
              <ResultSkeleton />
            ) : (
              <RequestState
                pending={false}
                error={query.error}
                label="branches"
                retry={() => {
                  query.refetch();
                }}
              />
            )}
            {query.isSuccess ? <NoBranches edit={editFilters} /> : null}
          </>
        ) : undefined
      }
      footer={
        items.length && !isUnavailable(query.error) ? (
          <PageFooter
            more={query.hasNextPage}
            pending={query.isFetchingNextPage}
            failed={query.isFetchNextPageError}
            load={() => {
              query.fetchNextPage();
            }}
          />
        ) : undefined
      }
    />
  );
}

function ResultViewControl({
  selected,
  choose,
}: {
  selected: 'list' | 'map';
  choose: (value: 'list' | 'map') => void;
}) {
  const { colors, sizes, radius, space } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[
        styles.segment,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          padding: space[4],
          gap: space[4],
          borderRadius: radius.control,
        },
      ]}
    >
      {(['list', 'map'] as const).map(value => {
        const active = value === selected;
        const label = value === 'list' ? 'List' : 'Map';
        return (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={label}
            accessibilityState={{ checked: active }}
            onPress={() => choose(value)}
            style={[
              styles.segmentOption,
              {
                minHeight: sizes.touch,
                borderRadius: radius.control,
                backgroundColor: active ? colors.primary : colors.surface,
              },
            ]}
          >
            <AppText variant="label" color={active ? 'onPrimary' : 'ink'}>
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function ResultSkeleton() {
  const { colors, radius, space, sizes } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <LoadingState label="Loading branches" />
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={{ gap: space[12] }}
      >
        {[0, 1].map(key => (
          <View
            key={key}
            style={[
              styles.skeleton,
              {
                backgroundColor: colors.surface,
                borderRadius: radius.card,
                padding: space[12],
                gap: space[12],
              },
            ]}
          >
            <View
              style={{
                width: sizes.avatar,
                height: sizes.avatar,
                borderRadius: radius.control,
                backgroundColor: colors.disabledSurface,
              }}
            />
            <View style={[styles.skeletonCopy, { gap: space[8] }]}>
              <View
                style={{
                  backgroundColor: colors.disabledSurface,
                  borderRadius: radius.pill,
                  height: space[12],
                }}
              />
              <View
                style={[
                  styles.shortSkeleton,
                  {
                    backgroundColor: colors.disabledSurface,
                    borderRadius: radius.pill,
                    height: space[8],
                  },
                ]}
              />
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { minHeight: 200, justifyContent: 'center', overflow: 'hidden' },
  heroImage: { position: 'absolute', left: 0, top: 0 },
  heroTitle: { maxWidth: '60%' },
  segment: { flexDirection: 'row', borderWidth: 1 },
  segmentOption: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  skeleton: { flexDirection: 'row', alignItems: 'center' },
  skeletonCopy: { flex: 1 },
  shortSkeleton: { width: '60%' },
});
