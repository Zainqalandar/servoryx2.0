import React, { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm, Screen } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { AppHeader, Card, FilterChip } from '../../components/Surfaces';
import { TextField } from '../../components/TextField';
import {
  ArrowRightIcon,
  MapPinIcon,
  SlidersHorizontalIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSession } from '../../services/session';
import { searchFilters, type SearchFilters } from './discoveryApi';
import { useDiscoveryFilters, type ExploreStack } from './navigation';
import {
  BackHeader,
  BranchCard,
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

export function ExploreScreen({
  navigation,
}: NativeStackScreenProps<ExploreStack, 'Discovery'>) {
  const { space } = useAppTheme();
  const { filters, selectFilters } = useDiscoveryFilters();
  const highlights = useHighlights(filters);
  const online = useSession(state => state.online);
  return (
    <Screen bottomInset={false}>
      <AppHeader title="Explore" />
      {!online ? <OfflineBanner /> : null}
      <Card feature style={{ padding: space[24] }}>
        <AppText variant="display" color="onFeature">
          Find local services
        </AppText>
        <AppText color="featureMuted">Search by city or service area.</AppText>
      </Card>
      <Button
        label={locationLabel(filters)}
        accessibilityLabel={`Choose search location, ${locationLabel(filters)}`}
        icon={MapPinIcon}
        variant="secondary"
        onPress={() =>
          navigation.navigate('Filters', { editingResults: false })
        }
      />
      <TypeChoices
        value={filters.businessType}
        onChange={businessType => selectFilters({ ...filters, businessType })}
      />
      <Button
        label="Search branches"
        icon={ArrowRightIcon}
        onPress={() => navigation.navigate('Results', { filters })}
      />
      <AppText variant="section" accessibilityRole="header">
        {filters.serviceArea || filters.city
          ? 'Branches serving this area'
          : 'Available branches'}
      </AppText>
      {highlights.data?.items.map(branch => (
        <BranchCard
          key={branch.id}
          branch={branch}
          open={() => navigation.push('BranchProfile', { branchId: branch.id })}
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
    <KeyboardForm bottomInset={false}>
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
      <Button
        label="Show branches"
        onPress={() => {
          submit();
        }}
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
  const open = (branchId: string) =>
    navigation.push('BranchProfile', { branchId });
  const header = (
    <View style={{ gap: space[12] }}>
      <BackHeader title="Search results" onBack={navigation.goBack} />
      <AppText color="muted">
        {typeLabels[filters.businessType]} · {locationLabel(filters)}
      </AppText>
      <Button
        label="Edit filters"
        variant="secondary"
        icon={SlidersHorizontalIcon}
        onPress={() => navigation.push('Filters', { editingResults: true })}
      />
      {!online ? <OfflineBanner /> : null}
      {items.length ? (
        <>
          <View style={[styles.wrap, { gap: space[8] }]}>
            <FilterChip
              label="List"
              selection="radio"
              selected={view === 'list'}
              onPress={() => setView('list')}
            />
            <FilterChip
              label="Map"
              selection="radio"
              selected={view === 'map'}
              onPress={() => setView('map')}
            />
          </View>
          <AppText variant="label" accessibilityLiveRegion="polite">
            {items.length} {items.length === 1 ? 'branch' : 'branches'} shown
          </AppText>
          {view === 'map' ? (
            <BranchMap
              items={items}
              open={open}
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
        <BranchCard branch={item} open={() => open(item.id)} />
      )}
      empty={
        !items.length ? (
          <>
            <RequestState
              pending={query.isPending && online}
              error={query.error}
              label="branches"
              retry={() => {
                query.refetch();
              }}
            />
            {query.isSuccess ? <NoBranches /> : null}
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

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
