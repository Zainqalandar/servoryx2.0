import React, { useMemo, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type FlatList } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  DropletIcon,
  LocateFixedIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner } from '../../components/States';
import { Card } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CompanyBranchMap } from './CompanyBranchMap';
import { CompanyAboutTab } from './CompanyProfileTabs';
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
import { distinctBranches, useCompanyBranches } from './queries';

const tabs = ['Branches', 'About'] as const;
type Tab = (typeof tabs)[number];

function BranchIcon({ type }: { type: BusinessType }) {
  const { colors, radius, sizes } = useAppTheme();
  const plumbing = type === 'PLUMBING';
  const Icon = plumbing ? DropletIcon : ZapIcon;
  const icon = (
    <Icon
      size={sizes.smallIcon}
      color={plumbing ? colors.plumbing : colors.electrical}
      accessible={false}
    />
  );
  return (
    <View
      style={[
        styles.control,
        {
          width: sizes.brandMark,
          height: sizes.brandMark,
          backgroundColor: plumbing
            ? colors.plumbingSoft
            : colors.electricalSoft,
          borderRadius: radius.control,
        },
      ]}
    >
      {icon}
    </View>
  );
}

function branchSummary(branch: CompanyBranch) {
  return `${typeLabels[branch.business.type]} · ${branch.serviceCount} ${
    branch.serviceCount === 1 ? 'service' : 'services'
  }`;
}

function SelectedBranchCard({
  branch,
  fromExplore,
  onLocate,
  onServices,
}: {
  branch: CompanyBranch;
  fromExplore: boolean;
  onLocate: () => void;
  onServices: () => void;
}) {
  const { colors, sizes, space, motion } = useAppTheme();
  const status = fromExplore ? 'Selected from Explore' : 'Selected branch';
  return (
    <Card style={{ padding: space[12], borderColor: colors.primary }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Zoom to ${branch.name} on map`}
        accessibilityHint={`${status}, ${branch.city}, ${branchSummary(
          branch,
        )}`}
        onPress={onLocate}
        style={({ pressed }) => [
          styles.identity,
          {
            gap: space[12],
            minHeight: sizes.touch,
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <BranchIcon type={branch.business.type} />
        <View style={[styles.branchInfo, { gap: space[4] }]}>
          <View style={[styles.branchStatus, { gap: space[8] }]}>
            <AppText variant="label" color="primary">
              {status}
            </AppText>
            <LocateFixedIcon
              size={sizes.smallIcon}
              color={colors.primary}
              accessible={false}
            />
          </View>
          <AppText variant="subtitle" numberOfLines={2} ellipsizeMode="tail">
            {branch.name}
          </AppText>
          <AppText variant="meta" color="muted">
            {branchSummary(branch)}
          </AppText>
        </View>
      </Pressable>
      <Button
        style={styles.serviceAction}
        label="View services"
        accessibilityHint={`Opens services at ${branch.name}, ${branch.city}`}
        icon={ArrowRightIcon}
        onPress={onServices}
      />
    </Card>
  );
}

export function CompanyProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'CompanyProfile'>) {
  const { companyId, selectedBranchId, fromExplore, openMapAtBranch } =
    route.params;
  const { colors, sizes, space, radius } = useAppTheme();
  const online = useSession(state => state.online);
  const list = useRef<FlatList<CompanyBranch>>(null);
  const [tab, setTab] = useState<Tab>('Branches');
  const branchesOffset = useRef(0);
  const [category, setCategory] = useState<BusinessType>();
  const [selection, setSelection] = useState(
    selectedBranchId
      ? { id: selectedBranchId, zoom: !!openMapAtBranch }
      : undefined,
  );
  const [refreshing, setRefreshing] = useState(false);
  const profile = useQuery({
    queryKey: ['discovery', 'company', companyId],
    queryFn: ({ signal }) => discoveryApi.company(companyId, signal),
  });
  const company = isUnavailable(profile.error) ? undefined : profile.data;
  const allBranches = useCompanyBranches(
    companyId,
    undefined,
    selectedBranchId,
    !!company,
  );
  const allData = isUnavailable(allBranches.error)
    ? undefined
    : allBranches.data;
  const allPage = allData?.pages.at(-1);
  const allItems = useMemo(() => {
    const branches = allData?.pages.flatMap(result => result.items) ?? [];
    if (allPage?.selected) branches.push(allPage.selected);
    return distinctBranches(branches);
  }, [allData, allPage]);
  const matchingItems = useMemo(
    () => category
      ? allItems.filter(branch => branch.business.type === category)
      : allItems,
    [allItems, category],
  );
  const knownCategoryTotal = category === 'ELECTRICAL'
    ? allPage?.summary.electrical
    : allPage?.summary.plumbing;
  const needsCategoryPage = !!category && !!allBranches.hasNextPage &&
    knownCategoryTotal !== undefined && matchingItems.length < knownCategoryTotal;
  const categoryBranches = useCompanyBranches(
    companyId,
    category,
    selectedBranchId,
    !!company && needsCategoryPage,
  );
  const branches = needsCategoryPage ? categoryBranches : allBranches;
  const categoryData = needsCategoryPage && !isUnavailable(categoryBranches.error)
    ? categoryBranches.data
    : undefined;
  const categoryPage = categoryData?.pages.at(-1);
  const page = categoryPage ?? allPage;
  const entry = page?.selected;
  const items = useMemo(() => {
    if (isUnavailable(branches.error)) return [];
    if (!categoryData) return matchingItems;
    const results = categoryData.pages.flatMap(result => result.items);
    if (entry && entry.business.type === category) results.push(entry);
    return distinctBranches(results);
  }, [branches.error, category, categoryData, entry, matchingItems]);
  const selected =
    items.find(branch => branch.id === selection?.id) ?? items[0];
  const summary = page?.summary;
  const filteredTotal =
    category === 'ELECTRICAL'
      ? summary?.electrical
      : category === 'PLUMBING'
      ? summary?.plumbing
      : summary?.total;

  function selectBranch(id: string, fromList = false) {
    // A repeated tap should also recenter the map after a manual pan.
    setSelection({ id, zoom: true });
    if (fromList)
      list.current?.scrollToOffset({
        offset: branchesOffset.current,
        animated: false,
      });
  }

  function showOverview() {
    setSelection(current =>
      current?.zoom ? { ...current, zoom: false } : current,
    );
  }

  async function refresh() {
    if (!online) return;
    setRefreshing(true);
    try {
      const requests: Promise<unknown>[] = [profile.refetch()];
      if (company) requests.push(allBranches.refetch());
      if (company && needsCategoryPage) requests.push(categoryBranches.refetch());
      await Promise.all(requests);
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
        company && tab === 'Branches'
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
          hint={`${branchSummary(item)}, ${item.city}, ${item.countryCode}`}
          leading={<BranchIcon type={item.business.type} />}
          onPress={() => selectBranch(item.id, true)}
        >
          <AppText color="muted" variant="meta">
            {branchSummary(item)}
            {!item.name.toLowerCase().includes(item.city.toLowerCase())
              ? ` · ${item.city}`
              : ''}
          </AppText>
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
              {company.cover ? (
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
                <BranchRating rating={company.rating} />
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
                  <View style={{ gap: space[4] }}>
                    <AppText variant="section" accessibilityRole="header">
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
                    {selected &&
                    filteredTotal !== undefined &&
                    items.length < filteredTotal ? (
                      <AppText variant="meta" color="muted">
                        Map shows {items.length} of {filteredTotal} locations.
                      </AppText>
                    ) : null}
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
                          onPress={() => {
                            if (value === category) return;
                            showOverview();
                            setCategory(value);
                          }}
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
                    pending={online && allBranches.isPending}
                    error={
                      branches.isFetchNextPageError ? null : branches.error
                    }
                    retry={() => {
                      branches.refetch();
                    }}
                  />
                  {online && needsCategoryPage && categoryBranches.isPending &&
                  !items.length ? (
                    <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
                      Loading more branches…
                    </AppText>
                  ) : null}
                  {branches.isSuccess && !items.length ? (
                    <EmptyState
                      title="No available branches"
                      message="Choose another category to see this company’s branches."
                    />
                  ) : null}
                  {page &&
                  selectedBranchId &&
                  selection?.id === selectedBranchId &&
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
                  {selected ? (
                    <View
                      onLayout={({ nativeEvent }) => {
                        branchesOffset.current = nativeEvent.layout.y;
                      }}
                    >
                      <CompanyBranchMap
                        items={items}
                        selectedId={selected.id}
                        focus={
                          selection?.zoom && selection.id === selected.id
                            ? selection
                            : undefined
                        }
                        onShowAll={showOverview}
                        select={selectBranch}
                        online={online}
                      />
                    </View>
                  ) : null}
                  {selected ? (
                    <SelectedBranchCard
                      branch={selected}
                      fromExplore={
                        !!fromExplore && selected.id === selectedBranchId
                      }
                      onLocate={() => selectBranch(selected.id, true)}
                      onServices={() => {
                        if (
                          openMapAtBranch &&
                          selected.id === selectedBranchId
                        ) {
                          navigation.goBack();
                          return;
                        }
                        navigation.push('BranchServiceViewer', {
                          companyId,
                          businessId: selected.business.id,
                          branchId: selected.id,
                        });
                      }}
                    />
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
            </>
          ) : null}
        </View>
      }
      footer={
        company && tab === 'Branches' && page ? (
          <PageFooter
            more={(!category || needsCategoryPage) && branches.hasNextPage}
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
  branchInfo: { flex: 1, minWidth: 0 },
  branchStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  grow: { flexGrow: 1, flexShrink: 1 },
  divider: { borderBottomWidth: 1 },
  activeTab: { borderBottomWidth: 2 },
  category: { borderWidth: 1 },
  control: { alignItems: 'center', justifyContent: 'center' },
  serviceAction: { flexDirection: 'row-reverse' },
});
