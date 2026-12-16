import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type FlatList } from 'react-native';
import {
  useIsFocused,
  useNavigation,
  type NavigationProp,
} from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  DropletIcon,
  ListIcon,
  MapIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner } from '../../components/States';
import { Card, SectionHeader } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { reviewApi } from '../reviews/reviewApi';
import { showcaseApi, showcaseKey } from '../showcase/api';
import { CompanyBranchMap } from './CompanyBranchMap';
import {
  CompanyAboutTab,
  CompanyPortfolioTab,
  CompanyReviewsTab,
} from './CompanyProfileTabs';
import {
  discoveryApi,
  type BusinessType,
  type CompanyBranch,
} from './discoveryApi';
import type { ExploreStack } from './navigation';
import {
  BackHeader,
  BranchRating,
  DiscoveryRow,
  isUnavailable,
  PageFooter,
  PublicList,
  PublicPhoto,
  RequestState,
  typeLabels,
} from './parts';
import { useCompanyBranches } from './queries';

const tabs = ['Branches', 'About', 'Reviews', 'Portfolio'] as const;
type Tab = (typeof tabs)[number];
const previewLimit = 3;

function BusinessLabel({ type }: { type: BusinessType }) {
  const { colors, radius, sizes, space } = useAppTheme();
  const plumbing = type === 'PLUMBING';
  const Icon = plumbing ? DropletIcon : ZapIcon;
  const tone = plumbing ? 'plumbing' : 'electrical';
  return (
    <View
      style={[
        styles.wrap,
        {
          backgroundColor: plumbing
            ? colors.plumbingSoft
            : colors.electricalSoft,
          borderRadius: radius.control,
          paddingHorizontal: space[8],
          gap: space[4],
        },
      ]}
    >
      <Icon size={sizes.smallIcon} color={colors[tone]} accessible={false} />
      <AppText variant="label" color={tone}>
        {typeLabels[type]}
      </AppText>
    </View>
  );
}

export function CompanyProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'CompanyProfile'>) {
  const { companyId, selectedBranchId, fromExplore, openMapAtBranch } =
    route.params;
  const rootNavigation = useNavigation<NavigationProp<AppStack>>();
  const { colors, sizes, space, radius } = useAppTheme();
  const online = useSession(state => state.online);
  const focused = useIsFocused();
  const list = useRef<FlatList<CompanyBranch>>(null);
  const [tab, setTab] = useState<Tab>('Branches');
  const [view, setView] = useState<'list' | 'map'>(
    openMapAtBranch ? 'map' : 'list',
  );
  const [category, setCategory] = useState<BusinessType>();
  const [selection, setSelection] = useState(selectedBranchId);
  const [refreshing, setRefreshing] = useState(false);
  const profile = useQuery({
    queryKey: ['discovery', 'company', companyId],
    queryFn: ({ signal }) => discoveryApi.company(companyId, signal),
  });
  const company = isUnavailable(profile.error) ? undefined : profile.data;
  const branches = useCompanyBranches(
    companyId,
    category,
    selectedBranchId,
    !!company && (tab === 'Branches' || tab === 'About'),
  );
  const reviewTarget = { scope: 'COMPANY', id: companyId } as const;
  const portfolioTarget = {
    kind: 'portfolio',
    scope: 'COMPANY',
    targetId: companyId,
  } as const;
  const reviews = useQuery({
    queryKey: ['discovery', 'reviews', 'COMPANY', companyId, 'preview'],
    queryFn: ({ signal }) =>
      reviewApi.published(reviewTarget, null, signal, previewLimit),
    enabled: !!company && focused && online && tab === 'Reviews',
  });
  const portfolio = useQuery({
    queryKey: [...showcaseKey(portfolioTarget, null), 'preview'],
    queryFn: ({ signal }) =>
      showcaseApi.publicList(portfolioTarget, null, signal, previewLimit),
    enabled: !!company && focused && online && tab === 'Portfolio',
  });
  const reviewPreview = isUnavailable(reviews.error) ? undefined : reviews.data;
  const portfolioPreview = isUnavailable(portfolio.error)
    ? undefined
    : portfolio.data;
  const page = isUnavailable(branches.error)
    ? undefined
    : branches.data?.pages.at(-1);
  const entry = page?.selected;
  const items = useMemo(() => {
    if (!page) return [];
    const unique = new Map(
      branches.data?.pages.flatMap(result =>
        result.items.map(item => [item.id, item] as const),
      ),
    );
    if (entry && (!category || entry.business.type === category))
      unique.set(entry.id, entry);
    return [...unique.values()];
  }, [branches.data, category, entry, page]);
  const selected = items.find(branch => branch.id === selection) ?? items[0];
  const summary = page?.summary;
  const filteredTotal =
    category === 'ELECTRICAL'
      ? summary?.electrical
      : category === 'PLUMBING'
      ? summary?.plumbing
      : summary?.total;

  function selectBranch(id: string, fromList = false) {
    setSelection(id);
    if (fromList) list.current?.scrollToOffset({ offset: 0, animated: false });
  }

  async function refresh() {
    if (!online) return;
    setRefreshing(true);
    try {
      const requests = [profile.refetch()];
      if (company) {
        const currentTab =
          tab === 'Reviews'
            ? reviews
            : tab === 'Portfolio'
            ? portfolio
            : branches;
        await Promise.all([...requests, currentTab.refetch()]);
      } else {
        await Promise.all(requests);
      }
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <PublicList
      listRef={list}
      heading={
        <BackHeader title="Company profile" onBack={navigation.goBack} inline />
      }
      items={
        company && tab === 'Branches' && view === 'list'
          ? items.filter(item => item.id !== selected?.id)
          : []
      }
      identify={item => item.id}
      refreshing={refreshing}
      onRefresh={refresh}
      render={({ item }) => (
        <DiscoveryRow
          title={item.name}
          label={`Select ${item.name}`}
          dense
          onPress={() => selectBranch(item.id, true)}
        >
          <View style={[styles.wrap, { gap: space[8] }]}>
            <BusinessLabel type={item.business.type} />
            <AppText color="muted" variant="meta">
              {item.city}, {item.countryCode}
            </AppText>
          </View>
        </DiscoveryRow>
      )}
      header={
        <View style={{ gap: space[12] }}>
          {!online ? <OfflineBanner /> : null}
          <RequestState
            label="company profile"
            pending={online && profile.isPending}
            error={profile.error}
            retry={() => {
              profile.refetch();
            }}
          />
          {company ? (
            <>
              {company.cover && (tab !== 'Branches' || view === 'list') ? (
                <PublicPhoto
                  media={company.cover}
                  title={`${company.name} cover`}
                  aspectRatio={3.6}
                />
              ) : null}
              <View style={[styles.identity, { gap: space[12] }]}>
                <PublicPhoto
                  media={company.logo}
                  title={`${company.name} logo`}
                  thumbnail
                  thumbnailSize={sizes.avatar}
                  fit="contain"
                />
                <View style={styles.grow}>
                  <AppText variant="section" accessibilityRole="header">
                    {company.name}
                  </AppText>
                  <View style={[styles.wrap, { gap: space[4] }]}>
                    <BadgeCheckIcon
                      size={sizes.smallIcon}
                      color={colors.success}
                      accessible={false}
                    />
                    <AppText variant="label" color="success">
                      Verified company
                    </AppText>
                  </View>
                </View>
              </View>
              <View style={[styles.wrap, { gap: space[8] }]}>
                <BranchRating
                  rating={
                    tab === 'Reviews' && reviewPreview
                      ? reviewPreview.rating
                      : company.rating
                  }
                />
                <AppText variant="meta" color="muted">
                  {company.businesses
                    .map(item => typeLabels[item.type])
                    .join(' & ')}
                </AppText>
                <AppText variant="meta" color="muted">
                  {company.employeeCount}{' '}
                  {company.employeeCount === 1 ? 'employee' : 'employees'}
                </AppText>
              </View>
              <View
                accessibilityRole="tablist"
                style={[
                  styles.wrap,
                  styles.divider,
                  { borderColor: colors.border },
                ]}
              >
                {tabs.map(value => (
                  <Pressable
                    key={value}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: value === tab }}
                    onPress={() => {
                      if (value === tab) return;
                      setTab(value);
                      list.current?.scrollToOffset({
                        offset: 0,
                        animated: false,
                      });
                    }}
                    style={[
                      styles.control,
                      value === tab && styles.activeTab,
                      {
                        minHeight: sizes.touch,
                        paddingHorizontal: space[8],
                        borderColor: colors.primary,
                      },
                    ]}
                  >
                    <AppText
                      variant="label"
                      color={value === tab ? 'primary' : 'muted'}
                    >
                      {value === 'Branches' && summary
                        ? `Branches (${summary.total})`
                        : value}
                    </AppText>
                  </Pressable>
                ))}
              </View>
              {tab === 'Branches' ? (
                <>
                  <View style={[styles.split, { gap: space[8] }]}>
                    <View style={styles.grow}>
                      <AppText variant="subtitle" accessibilityRole="header">
                        Company branches
                      </AppText>
                      {summary ? (
                        <AppText variant="meta" color="muted">
                          {summary.total}{' '}
                          {summary.total === 1 ? 'branch' : 'branches'} across{' '}
                          {summary.cities}{' '}
                          {summary.cities === 1 ? 'city' : 'cities'}
                        </AppText>
                      ) : null}
                    </View>
                    <View
                      accessibilityRole="radiogroup"
                      style={[
                        styles.wrap,
                        {
                          gap: space[4],
                          padding: space[4],
                          backgroundColor: colors.disabledSurface,
                          borderRadius: radius.control,
                        },
                      ]}
                    >
                      {(['list', 'map'] as const).map(value => {
                        const Icon = value === 'list' ? ListIcon : MapIcon;
                        const active = view === value;
                        const label = value === 'list' ? 'List' : 'Map';
                        return (
                          <Pressable
                            key={value}
                            onPress={() => setView(value)}
                            accessibilityRole="radio"
                            accessibilityLabel={label}
                            accessibilityState={{ checked: active }}
                            style={[
                              styles.segmentOption,
                              {
                                minHeight: sizes.touch,
                                paddingHorizontal: space[8],
                                gap: space[4],
                                borderRadius: radius.control,
                                backgroundColor: active
                                  ? colors.surface
                                  : colors.transparent,
                              },
                            ]}
                          >
                            <Icon
                              size={sizes.smallIcon}
                              color={active ? colors.primary : colors.muted}
                              accessible={false}
                            />
                            <AppText
                              variant="label"
                              color={active ? 'primary' : 'muted'}
                            >
                              {label}
                            </AppText>
                          </Pressable>
                        );
                      })}
                    </View>
                  </View>
                  {summary ? (
                    <View
                      accessibilityRole="radiogroup"
                      style={[styles.wrap, { gap: space[8] }]}
                    >
                      {(
                        [
                          ['All', undefined, summary.total],
                          ['Electrical', 'ELECTRICAL', summary.electrical],
                          ['Plumbing', 'PLUMBING', summary.plumbing],
                        ] as const
                      ).map(([label, value, total]) => (
                        <Pressable
                          key={label}
                          onPress={() => setCategory(value)}
                          accessibilityRole="radio"
                          accessibilityLabel={`${label}, ${total} ${
                            total === 1 ? 'branch' : 'branches'
                          }`}
                          accessibilityState={{ checked: value === category }}
                          style={[
                            styles.control,
                            styles.category,
                            {
                              minHeight: sizes.touch,
                              paddingHorizontal: space[12],
                              borderRadius: radius.pill,
                              borderColor:
                                value === category
                                  ? colors.primary
                                  : colors.border,
                              backgroundColor:
                                value === category
                                  ? colors.primarySoft
                                  : colors.surface,
                            },
                          ]}
                        >
                          <AppText
                            variant="label"
                            color={value === category ? 'primary' : 'ink'}
                          >
                            {label} {total}
                          </AppText>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                  <RequestState
                    label="company branches"
                    pending={online && branches.isPending}
                    error={
                      branches.isFetchNextPageError ? null : branches.error
                    }
                    retry={() => {
                      branches.refetch();
                    }}
                  />
                  {branches.isSuccess && !items.length ? (
                    <EmptyState
                      title="No available branches"
                      message="Choose another category to see this company’s branches."
                    />
                  ) : null}
                  {page &&
                  selectedBranchId &&
                  selection === selectedBranchId &&
                  !entry ? (
                    <AppText
                      variant="meta"
                      color="muted"
                      accessibilityRole="alert"
                    >
                      The branch you opened is unavailable. Choose another
                      company location below.
                    </AppText>
                  ) : null}
                  {view === 'map' && selected ? (
                    <>
                      <CompanyBranchMap
                        key={category ?? 'all'}
                        items={items}
                        selectedId={selected.id}
                        focusBranchId={
                          openMapAtBranch ? selectedBranchId : undefined
                        }
                        select={selectBranch}
                        showList={() => setView('list')}
                        online={online}
                      />
                      <View style={[styles.wrap, { gap: space[12] }]}>
                        <AppText variant="label" color="primary">
                          ● Selected branch
                        </AppText>
                        <AppText variant="meta" color="muted">
                          ● Other locations
                        </AppText>
                      </View>
                      {filteredTotal !== undefined &&
                      items.length < filteredTotal ? (
                        <AppText variant="meta" color="muted">
                          {items.length} of {filteredTotal} locations shown
                        </AppText>
                      ) : null}
                    </>
                  ) : null}
                  {selected ? (
                    <Card
                      style={{
                        backgroundColor: colors.primarySoft,
                        borderColor: colors.primary,
                      }}
                    >
                      <AppText variant="label" color="primary">
                        {fromExplore && selected.id === selectedBranchId
                          ? 'Selected from Explore'
                          : 'Selected branch'}
                      </AppText>
                      <View style={[styles.split, { gap: space[8] }]}>
                        <View style={styles.grow}>
                          <AppText variant="subtitle">{selected.name}</AppText>
                          <AppText variant="meta" color="muted">
                            {typeLabels[selected.business.type]} ·{' '}
                            {selected.serviceCount}{' '}
                            {selected.serviceCount === 1
                              ? 'service'
                              : 'services'}
                          </AppText>
                        </View>
                        <Button
                          label="View services"
                          icon={ArrowRightIcon}
                          onPress={() => {
                            if (
                              openMapAtBranch &&
                              selected.id === selectedBranchId
                            ) {
                              navigation.goBack();
                              return;
                            }
                            navigation.push('InquiryServices', {
                              companyId,
                              businessId: selected.business.id,
                              branchId: selected.id,
                              browse: true,
                            });
                          }}
                        />
                      </View>
                    </Card>
                  ) : null}
                </>
              ) : null}
              {tab === 'About' ? (
                <CompanyAboutTab
                  company={company}
                  counts={summary}
                  openBusiness={businessId =>
                    navigation.push('BusinessProfile', { businessId })
                  }
                  contact={() =>
                    navigation.push('InquiryBranches', { companyId })
                  }
                />
              ) : null}
              {tab === 'Reviews' ? (
                <>
                  <SectionHeader title="Company reviews" />
                  <RequestState
                    label="company reviews"
                    pending={online && reviews.isPending}
                    error={reviews.error}
                    retry={() => {
                      reviews.refetch();
                    }}
                  />
                  {reviewPreview ? (
                    <CompanyReviewsTab
                      page={reviewPreview}
                      openReviews={() =>
                        rootNavigation.navigate('PublicReviews', reviewTarget)
                      }
                    />
                  ) : null}
                </>
              ) : null}
              {tab === 'Portfolio' ? (
                <>
                  <RequestState
                    label="company portfolio"
                    pending={online && portfolio.isPending}
                    error={portfolio.error}
                    retry={() => {
                      portfolio.refetch();
                    }}
                  />
                  {portfolioPreview ? (
                    <CompanyPortfolioTab
                      items={portfolioPreview.items}
                      hasMore={portfolioPreview.page.hasMore}
                      openPortfolio={() =>
                        rootNavigation.navigate(
                          'PublicShowcase',
                          portfolioTarget,
                        )
                      }
                      openProject={id =>
                        rootNavigation.navigate('ShowcaseDetail', {
                          ...portfolioTarget,
                          id,
                        })
                      }
                    />
                  ) : null}
                </>
              ) : null}
            </>
          ) : null}
        </View>
      }
      footer={
        company && tab === 'Branches' && page ? (
          <PageFooter
            more={branches.hasNextPage}
            pending={branches.isFetchingNextPage}
            failed={branches.isFetchNextPageError}
            load={() => {
              branches.fetchNextPage();
            }}
          />
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  identity: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  split: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grow: { flexGrow: 1, flexShrink: 1 },
  divider: { borderBottomWidth: 1 },
  activeTab: { borderBottomWidth: 2 },
  category: { borderWidth: 1 },
  control: { alignItems: 'center', justifyContent: 'center' },
  segmentOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
