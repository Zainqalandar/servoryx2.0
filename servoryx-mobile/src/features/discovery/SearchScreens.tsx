import React, { useRef, useState } from 'react';
import {
  Animated,
  useAnimatedValue,
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type FlatList,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useScrollToTop } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  SlidersHorizontalIcon,
  DropletIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner, Skeleton } from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ExploreSearchBar, ExploreToolbar } from './ExploreHeader';
import { CityBranchCard, CityServiceCard } from './CityExploreCards';
import type {
  BusinessType,
  CityService,
  ExploreFeedFilters,
  ExploreIssue,
} from './discoveryApi';
import { useExplorePreference } from './explorePreference';
import { serviceTarget, type ExploreStack } from './navigation';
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
const shortcuts = [
  {
    issue: 'leaks',
    title: 'Leaks',
    icon: require('../../assets/explore-leaks.webp'),
  },
  {
    issue: 'sockets',
    title: 'Sockets',
    icon: require('../../assets/explore-sockets.webp'),
  },
  {
    issue: 'drains',
    title: 'Drains',
    icon: require('../../assets/explore-drains.webp'),
  },
  {
    issue: 'lighting',
    title: 'Lighting',
    icon: require('../../assets/explore-lighting.webp'),
  },
] as const;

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
  const [edition, setEdition] = useState(() => ({
    seed: newSeed(),
    refreshed: false,
  }));
  const list = useRef<FlatList<CityService>>(null);
  const filters: ExploreFeedFilters = {
    seed: edition.seed,
    cityKey: location?.city.key,
    areaKey: location?.area?.key,
    businessType,
  };
  const scope = [
    filters.cityKey,
    filters.areaKey,
    businessType,
    edition.seed,
  ].join('|');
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
  const [showFilters, setShowFilters] = useState(false);
  const insets = useSafeAreaInsets();
  const scrollY = useAnimatedValue(0);
  useScrollToTop(list);
  const gutterLeft = Math.max(space[16], insets.left);
  const gutterRight = Math.max(space[16], insets.right);
  const contentWidth =
    Math.min(width, sizes.content) - gutterLeft - gutterRight;
  const cardWidth = Math.min(
    contentWidth,
    Math.max(164 * fontScale, (contentWidth - space[12]) / 2),
  );
  const tileSize = Math.max((contentWidth - 3 * space[8]) / 4, 72 * fontScale);
  const openBranch = (companyId: string, branchId: string) =>
    navigation.push('CompanyProfile', {
      companyId,
      selectedBranchId: branchId,
      fromExplore: true,
    });
  const search = (issue?: ExploreIssue) =>
    navigation.navigate('BranchSearch', {
      filters: {
        ...filters,
        issue,
        businessType: issue ? undefined : businessType,
      },
    });
  const headerActions = { location, openLocation, openSearch: () => search() };
  const insetStyle = {
    alignSelf: 'center' as const,
    width: '100%' as const,
    maxWidth: sizes.content,
    paddingLeft: gutterLeft,
    paddingRight: gutterRight,
  };
  const header = (
    <>
      <ExploreSearchBar {...headerActions} />
      <View
        style={[
          insetStyle,
          { gap: space[4], paddingTop: space[4], paddingBottom: space[12] },
        ]}
      >
        {!online && (
          <OfflineBanner
            message={
              items.length || branches.items.length
                ? 'Showing last loaded results. Reconnect to refresh.'
                : 'Reconnect to load Explore listings.'
            }
          />
        )}
        <View style={[styles.line, styles.spread, { gap: space[8] }]}>
          <AppText
            variant="section"
            style={styles.strong}
            accessibilityRole="header"
          >
            What needs fixing?
          </AppText>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Filter by service type"
            accessibilityState={{ expanded: showFilters }}
            onPress={() => setShowFilters(!showFilters)}
            style={[
              styles.line,
              styles.filter,
              { minWidth: sizes.touch, minHeight: sizes.touch, gap: space[4] },
            ]}
          >
            {businessType && (
              <AppText variant="label" color="primary">
                {typeLabels[businessType]}
              </AppText>
            )}
            <SlidersHorizontalIcon
              color={colors.primary}
              size={sizes.smallIcon}
              accessible={false}
            />
          </Pressable>
        </View>
        {showFilters && (
          <CategoryPicker value={businessType} onChange={setType} />
        )}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: space[8] }}
        >
          {shortcuts.map(({ issue, title, icon }) => (
            <Pressable
              key={issue}
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={() => search(issue)}
              style={({ pressed }) => [
                styles.tile,
                {
                  width: tileSize,
                  gap: space[4],
                  opacity: pressed ? motion.pressedOpacity : 1,
                },
              ]}
            >
              <Image
                source={icon}
                accessible={false}
                style={{
                  width: tileSize,
                  height: tileSize,
                  borderRadius: radius.control,
                }}
              />
              <AppText variant="meta" style={styles.strong}>
                {title}
              </AppText>
            </Pressable>
          ))}
        </ScrollView>
        <View
          style={[
            styles.line,
            styles.spread,
            { gap: space[4], minHeight: sizes.touch },
          ]}
        >
          <AppText
            variant="section"
            style={styles.strong}
            accessibilityRole="header"
          >
            {location ? 'Local branches' : 'Available branches'}
          </AppText>
          {!!branches.items.length && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="See all branches"
              onPress={() =>
                navigation.push('CityBranches', {
                  filters,
                  location: location ?? undefined,
                })
              }
              style={[
                styles.railLink,
                { minHeight: sizes.touch, paddingHorizontal: space[4] },
              ]}
            >
              <AppText variant="body" style={styles.strong} color="primary">
                See all
              </AppText>
            </Pressable>
          )}
        </View>
        {branches.items.length ? (
          <ScrollView
            key={scope}
            horizontal
            snapToInterval={cardWidth + space[12]}
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: space[12] }}
          >
            {distinctBranches(branches.items).map(branch => (
              <CityBranchCard
                key={branch.id}
                branch={branch}
                selectedCity={location?.city.name}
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
        <AppText
          variant="section"
          accessibilityRole="header"
          style={[styles.strong, { marginTop: space[12] }]}
        >
          {location ? 'Recommended for you' : 'Services across Pakistan'}
        </AppText>
      </View>
    </>
  );
  const empty = services.isSuccess ? (
    <View style={{ gap: space[8] }}>
      <EmptyState
        title="No matching services"
        message={
          businessType
            ? 'View all categories to browse other services.'
            : 'There are no available services to show right now.'
        }
      />
      {businessType ? (
        <Button
          variant="secondary"
          label="View all categories"
          onPress={() => setType(undefined)}
        />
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
    <View style={[styles.screen, { backgroundColor: colors.surface }]}>
      {/* Keep the area exposed by pull-to-refresh continuous with the toolbar. */}
      <View
        pointerEvents="none"
        style={[styles.headerBackdrop, { backgroundColor: colors.exploreHeader }]}
      />
      <ExploreToolbar {...headerActions} scrollY={scrollY} />
      <Animated.FlatList
        ref={list}
        contentInsetAdjustmentBehavior="never"
        automaticallyAdjustContentInsets={false}
        overScrollMode="never"
        contentContainerStyle={[styles.feedContent, { backgroundColor: colors.surface }]}
        data={items}
        keyExtractor={item => item.branchServiceId}
        ListHeaderComponent={header}
        ListEmptyComponent={<View style={insetStyle}>{empty}</View>}
        renderItem={({ item }) => (
          <View style={[insetStyle, { marginBottom: space[16] }]}>
            <CityServiceCard
              service={item}
              selectedCity={location?.city.name}
              openCompany={() => openBranch(item.company.id, item.branchId)}
              openChat={() =>
                navigation.push('NewInquiry', {
                  ...serviceTarget(item),
                  fromCityExplore: true,
                })
              }
              openService={() =>
                navigation.push('ServiceDetail', {
                  ...serviceTarget(item),
                  coverage:
                    location &&
                    cityNameKey(location.city.name) === cityNameKey(item.city)
                      ? location.area
                      : undefined,
                  fromCityExplore: true,
                })
              }
            />
          </View>
        )}
        onScroll={Animated.event(
          [{ nativeEvent: { contentOffset: { y: scrollY } } }],
          { useNativeDriver: true },
        )}
        scrollEventThrottle={16}
        initialNumToRender={3}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews={false}
        onEndReachedThreshold={0.4}
        refreshing={
          edition.refreshed && (branches.isLoading || services.isLoading)
        }
        onRefresh={
          online
            ? () => setEdition({ seed: newSeed(), refreshed: true })
            : undefined
        }
        onEndReached={services.isFetchNextPageError ? undefined : loadMore}
        ListFooterComponent={
          <View style={[insetStyle, { paddingBottom: space[24] }]}>
            {items.length ? (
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
            ) : undefined}
          </View>
        }
      />
    </View>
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
                location
                  ? `${location.city.name}${
                      location.area ? ' · ' + location.area.name : ''
                    }`
                  : undefined,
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
  screen: { flex: 1 },
  feedContent: { flexGrow: 1 },
  headerBackdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: '50%' },
  line: { flexDirection: 'row', alignItems: 'center' },
  filter: { justifyContent: 'flex-end', flexShrink: 1 },
  tile: { alignItems: 'center' },
  strong: { fontWeight: '700' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  spread: { justifyContent: 'space-between' },
  control: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  railLink: { justifyContent: 'center' },
});
