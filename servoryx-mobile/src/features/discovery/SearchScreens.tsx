import React, { useRef, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type FlatList,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronDownIcon,
  DropletIcon,
  MapPinIcon,
  SearchIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner, Skeleton } from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CityBranchCard, CityServiceCard } from './CityExploreCards';
import type {
  BusinessType,
  CityService,
  ExploreFeedFilters,
} from './discoveryApi';
import { useExplorePreference } from './explorePreference';
import type { ExploreStack } from './navigation';
import {
  BackHeader,
  PageFooter,
  PublicList,
  RequestState,
  typeLabels,
} from './parts';
import {
  distinctBranches,
  useExploreBranches,
  useExploreServices,
} from './queries';

const newSeed = () =>
  Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 14);
const cityNameKey = (name: string) =>
  name.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function ExploreScreen({
  navigation,
}: NativeStackScreenProps<ExploreStack, 'Discovery'>) {
  const { colors, sizes, space, radius, motion } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const preference = useExplorePreference();
  const location = preference.data;
  const openLocation = () => navigation.navigate('ExploreLocation');
  const [businessType, setType] = useState<BusinessType>();
  const [edition, setEdition] = useState(() => ({ seed: newSeed(), refreshed: false }));
  const list = useRef<FlatList<CityService>>(null);
  const filters: ExploreFeedFilters = {
    seed: edition.seed,
    cityKey: location?.city.key,
    areaKey: location?.area?.key,
    businessType,
  };
  const scope = [filters.cityKey, filters.areaKey, businessType, edition.seed].join('|');
  const lastScope = useRef(scope);
  React.useEffect(() => {
    if (lastScope.current !== scope) {
      lastScope.current = scope;
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
  }, [scope]);

  const branches = useExploreBranches(filters, 8, !preference.isPending);
  const services = useExploreServices(filters, !preference.isPending);
  const items = [
    ...new Map(
      services.items.map(item => [item.branchServiceId, item]),
    ).values(),
  ];
  const online = useSession(state => state.online);
  const cardWidth = Math.min(width - space[40], fontScale > 1.25 ? 280 : 196);
  const openBranch = (companyId: string, branchId: string) =>
    navigation.push('CompanyProfile', {
      companyId,
      selectedBranchId: branchId,
      fromExplore: true,
    });

  function refresh() {
    setEdition({ seed: newSeed(), refreshed: true });
  }

  const locationLabel = location
    ? location.area
      ? `${location.city.name} · ${location.area.name}`
      : `${location.city.name}, PK`
    : 'Choose city';
  const header = (
    <View style={{ gap: space[12] }}>
      <View style={[styles.wrap, styles.spread, { gap: space[8] }]}>
        <AppText variant="display" accessibilityRole="header">
          Explore
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            location ? `Change location, ${locationLabel}` : locationLabel
          }
          onPress={openLocation}
          style={({ pressed }) => [
            styles.control,
            {
              maxWidth: '100%',
              minHeight: sizes.touch,
              gap: space[4],
              padding: space[8],
              borderColor: colors.controlBorder,
              borderRadius: radius.control,
              backgroundColor: pressed ? colors.primarySoft : colors.surface,
            },
          ]}
        >
          <MapPinIcon
            color={colors.primary}
            size={sizes.smallIcon}
            accessible={false}
          />
          <AppText variant="label" style={styles.shrink}>
            {locationLabel}
          </AppText>
          <ChevronDownIcon
            color={colors.ink}
            size={sizes.smallIcon}
            accessible={false}
          />
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => navigation.navigate('BranchSearch')}
        style={({ pressed }) => [
          styles.control,
          {
            minHeight: sizes.control,
            padding: space[12],
            gap: space[8],
            borderColor: colors.controlBorder,
            borderRadius: radius.control,
            backgroundColor: colors.surface,
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <SearchIcon
          color={colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
        <AppText color="muted">Search branches</AppText>
      </Pressable>
      <CategoryPicker value={businessType} onChange={setType} />
      {!online ? (
        <OfflineBanner
          message={
            items.length || branches.items.length
              ? 'Showing last loaded results. Reconnect to refresh.'
              : 'Reconnect to load Explore listings.'
          }
        />
      ) : null}
          <View style={[styles.wrap, styles.spread, { gap: space[4] }]}>
            <AppText variant="section" accessibilityRole="header">
              Available branches
            </AppText>
            {branches.items.length ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="See all branches"
                onPress={() =>
                  navigation.push('CityBranches', { filters, location: location ?? undefined })
                }
                style={[
                  styles.railLink,
                  {
                    minHeight: sizes.touch,
                    paddingHorizontal: space[4],
                  },
                ]}
              >
                <AppText variant="label" color="primary">
                  See all
                </AppText>
              </Pressable>
            ) : null}
          </View>
          {branches.items.length ? (
            <ScrollView
              key={scope}
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: space[8] }}
            >
              {distinctBranches(branches.items).map(branch => (
                <CityBranchCard
                  key={branch.id}
                  branch={branch}
                  width={cardWidth}
                  onPress={() => openBranch(branch.company.id, branch.id)}
                />
              ))}
            </ScrollView>
          ) : branches.isSuccess ? (
            <AppText variant="meta" color="muted">
              No matching branches.
            </AppText>
          ) : null}
          {online && branches.isPending ? (
            <Skeleton label="Loading branches" />
          ) : (
            <RequestState
              pending={false}
              error={branches.error}
              label="branches"
              retry={() => branches.refetch()}
            />
          )}
          <AppText variant="section" accessibilityRole="header">
            {location ? 'Services for you' : 'Services across Pakistan'}
          </AppText>
          {location ? (
            <AppText variant="meta" color="muted">
              {location.city.name} and surrounding cities take priority.
            </AppText>
          ) : null}
    </View>
  );
  const empty = services.isSuccess ? (
    <View style={{ gap: space[8] }}>
      <EmptyState
        title="No matching services"
        message={businessType
          ? 'View all categories to browse other services.'
          : 'There are no available services to show right now.'}
      />
      {businessType ? (
        <Button variant="secondary" label="View all categories" onPress={() => setType(undefined)} />
      ) : null}
    </View>
  ) : online && services.isPending ? (
    <Skeleton label="Loading services" />
  ) : (
    <RequestState
      pending={false}
      error={services.error}
      label="services"
      retry={() => services.refetch()}
    />
  );

  function loadMore() {
    if (online && services.hasNextPage && !services.isFetching)
      services.fetchNextPage({ cancelRefetch: false });
  }
  return (
    <PublicList
      listRef={list}
      header={header}
      items={items}
      identify={item => item.branchServiceId}
      render={({ item }) => (
        <CityServiceCard
          service={item}
          openCompany={() => openBranch(item.company.id, item.branchId)}
          openService={() =>
            navigation.push('ServiceDetail', {
              branchId: item.branchId,
              serviceId: item.serviceId,
              coverage: location && cityNameKey(location.city.name) === cityNameKey(item.city)
                ? location.area
                : undefined,
              fromCityExplore: true,
            })
          }
        />
      )}
      empty={empty}
      windowedFeed
      fixedTopInset
      refreshing={edition.refreshed && (branches.isLoading || services.isLoading)}
      onRefresh={online ? refresh : undefined}
      onEndReached={services.isFetchNextPageError ? undefined : loadMore}
      footer={
        items.length ? (
          <>
            {services.isError && !services.isFetchNextPageError ? (
              <RequestState
                pending={false}
                error={services.error}
                  label="services"
                  retry={() => services.refetch()}
              />
            ) : null}
            {online ? (
              <PageFooter
                more={services.hasNextPage}
                pending={services.isFetchingNextPage}
                failed={services.isFetchNextPageError}
                load={loadMore}
              />
            ) : null}
          </>
        ) : undefined
      }
    />
  );
}

const categories = [
  { value: undefined, label: 'All', icon: undefined, color: 'primary' },
  {
    value: 'PLUMBING',
    label: typeLabels.PLUMBING,
    icon: DropletIcon,
    color: 'plumbing',
  },
  {
    value: 'ELECTRICAL',
    label: typeLabels.ELECTRICAL,
    icon: ZapIcon,
    color: 'electrical',
  },
] as const;
function CategoryPicker({
  value,
  onChange,
}: {
  value?: BusinessType;
  onChange: (value?: BusinessType) => void;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.wrap, { gap: space[8] }]}
    >
      {categories.map(({ value: type, label, icon: Icon, color }) => (
        <Pressable
          accessibilityRole="radio"
          accessibilityLabel={label}
          accessibilityState={{ checked: value === type }}
          key={label}
          onPress={() => onChange(type)}
          style={({ pressed }) => [
            styles.control,
            {
              borderColor:
                value === type ? colors.primary : colors.controlBorder,
              backgroundColor:
                value === type || pressed ? colors.primarySoft : colors.surface,
              borderRadius: radius.control,
              paddingHorizontal: space[12],
              paddingVertical: space[8],
              minHeight: sizes.touch,
              gap: space[4],
            },
          ]}
        >
          {Icon ? (
            <Icon
              size={sizes.smallIcon}
              color={colors[color]}
              accessible={false}
            />
          ) : null}
          <AppText variant="label" color={value === type ? 'primary' : 'ink'}>
            {label}
          </AppText>
        </Pressable>
      ))}
    </View>
  );
}

export function CityBranchesScreen({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'CityBranches'>) {
  const { location, filters } = route.params;
  const branches = useExploreBranches(filters);
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const items = distinctBranches(branches.items);
  const load = () => {
    if (online && branches.hasNextPage && !branches.isFetching)
      branches.fetchNextPage({ cancelRefetch: false });
  };
  return (
    <PublicList
      bottomInset
      fixedTopInset
      header={
        <View style={{ gap: space[8] }}>
          <BackHeader
            title="Available branches"
            inline
            titleVariant="title"
            onBack={navigation.goBack}
          />
          {location || filters.businessType ? (
            <AppText variant="meta" color="muted">
              {[
                location ? `Prioritizes ${location.city.name} and surrounding cities` : undefined,
                filters.businessType && typeLabels[filters.businessType],
              ]
                .filter(Boolean)
                .join(' · ')}
            </AppText>
          ) : null}
          {!online ? (
            <OfflineBanner
              message={
                items.length
                  ? 'Showing last loaded branches.'
                  : 'Reconnect to load branches.'
              }
            />
          ) : null}
          {branches.isError &&
          !branches.isFetchNextPageError &&
          items.length ? (
            <RequestState
              pending={false}
              error={branches.error}
              retry={() => branches.refetch()}
              label="branches"
            />
          ) : null}
        </View>
      }
      items={items}
      identify={item => item.id}
      render={({ item }) => (
        <CityBranchCard
          branch={item}
          onPress={() =>
            navigation.push('CompanyProfile', {
              companyId: item.company.id,
              selectedBranchId: item.id,
              fromExplore: true,
            })
          }
        />
      )}
      empty={
        branches.isSuccess ? (
          <EmptyState
            title="No matching branches"
            message="Go back to browse a different category."
          />
        ) : (
          <RequestState
            pending={online && branches.isPending}
            error={branches.error}
            label="branches"
            retry={() => branches.refetch()}
          />
        )
      }
      footer={
        online && items.length ? (
          <PageFooter
            more={branches.hasNextPage}
            pending={branches.isFetchingNextPage}
            failed={branches.isFetchNextPageError}
            load={load}
          />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  spread: { justifyContent: 'space-between' },
  control: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  railLink: { justifyContent: 'center' },
  shrink: { flexShrink: 1 },
});
