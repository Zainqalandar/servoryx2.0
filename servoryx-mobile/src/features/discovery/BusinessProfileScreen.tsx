import React, { useMemo } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import {
  ArrowRightIcon,
  BadgeCheckIcon,
  DropletIcon,
  MapPinIcon,
  PackageIcon,
  StarIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner } from '../../components/States';
import { Divider, SectionHeader } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ReportLink } from '../admin/ReportLinks';
import { CompanyBranchMap } from './CompanyBranchMap';
import {
  discoveryApi,
  type PublicBranch,
  type PublicCompany,
} from './discoveryApi';
import type { ExploreStack } from './navigation';
import {
  BackHeader,
  BranchRating,
  isUnavailable,
  PageFooter,
  PublicList,
  PublicPhoto,
  RequestState,
  typeLabels,
} from './parts';
import { distinctBranches, useCompanyBranches, usePublicPage } from './queries';

type Business = Awaited<ReturnType<typeof discoveryApi.business>>;

function BusinessOverview({
  business,
  cover,
  logo,
  branchCount,
  openCompany,
}: {
  business: Business;
  cover: PublicCompany['cover'];
  logo: PublicCompany['logo'];
  branchCount?: number;
  openCompany: () => void;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { colors, motion, radius, sizes, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stackShortcuts = width < 360 || fontScale > 1.2;
  const plumbing = business.type === 'PLUMBING';
  const Icon = plumbing ? DropletIcon : ZapIcon;
  const accent = plumbing ? colors.plumbing : colors.electrical;
  const shortcuts = [
    {
      label: 'Products',
      icon: PackageIcon,
      open: () =>
        navigation.navigate('PublicShowcase', {
          kind: 'products',
          scope: 'BUSINESS',
          targetId: business.id,
        }),
    },
    {
      label: 'Reviews',
      icon: StarIcon,
      open: () =>
        navigation.navigate('PublicReviews', {
          scope: 'BUSINESS',
          id: business.id,
        }),
    },
  ];

  return (
    <View
      style={[
        styles.overview,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.feature,
        },
      ]}
    >
      <View style={styles.cover}>
        <PublicPhoto
          media={cover ?? logo}
          title={`${business.company.name} ${cover ? 'cover' : 'logo'}`}
          placeholder={Icon}
          fit={cover ? 'cover' : 'contain'}
          aspectRatio={2.7}
          edgeToEdge
          showFailure
        />
        <View
          style={[
            styles.category,
            {
              top: space[12],
              left: space[12],
              paddingHorizontal: space[12],
              paddingVertical: space[4],
              borderRadius: radius.control,
              backgroundColor: plumbing
                ? colors.plumbingSoft
                : colors.electricalSoft,
            },
          ]}
        >
          <AppText variant="label" style={{ color: accent }}>
            {typeLabels[business.type].toUpperCase()}
          </AppText>
        </View>
      </View>
      <View style={{ padding: space[16], gap: space[12] }}>
        <View
          style={[styles.row, { alignItems: 'flex-start', gap: space[12] }]}
        >
          <PublicPhoto
            media={logo}
            title={`${business.company.name} logo`}
            thumbnail
            thumbnailSize={sizes.avatar}
            fit="contain"
            placeholder={Icon}
          />
          <View style={[styles.grow, { gap: space[4] }]}>
            <AppText variant="section" accessibilityRole="header">
              {business.name}
            </AppText>
            <Pressable
              onPress={openCompany}
              accessibilityRole="button"
              accessibilityLabel={`View verified company ${business.company.name}`}
              style={({ pressed }) => [
                styles.wrap,
                {
                  minHeight: sizes.touch,
                  gap: space[4],
                  opacity: pressed ? motion.pressedOpacity : 1,
                },
              ]}
            >
              <AppText variant="meta" color="muted">
                By {business.company.name}
              </AppText>
              <BadgeCheckIcon
                size={sizes.smallIcon}
                color={colors.primary}
                accessible={false}
              />
            </Pressable>
          </View>
        </View>
        <View style={[styles.wrap, { columnGap: space[12], rowGap: space[4] }]}>
          <BranchRating rating={business.rating} />
          {branchCount !== undefined ? (
            <AppText variant="meta" color="muted">
              · {branchCount} {branchCount === 1 ? 'branch' : 'branches'}
            </AppText>
          ) : null}
        </View>
        {business.description ? (
          <AppText color="muted">{business.description}</AppText>
        ) : null}
        <Divider />
        <View style={styles.row}>
          {shortcuts.map(({ label, icon: ShortcutIcon, open }, index) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityLabel={`View ${
                business.name
              } ${label.toLowerCase()}`}
              onPress={open}
              style={({ pressed }) => [
                styles.shortcut,
                {
                  flexDirection: stackShortcuts ? 'column' : 'row',
                  minHeight: sizes.touch,
                  gap: space[4],
                  padding: space[4],
                  borderLeftWidth: index ? StyleSheet.hairlineWidth : 0,
                  borderLeftColor: colors.border,
                  opacity: pressed ? motion.pressedOpacity : 1,
                },
              ]}
            >
              <ShortcutIcon
                size={sizes.smallIcon}
                color={colors.muted}
                accessible={false}
              />
              <AppText variant="label" color="muted" style={styles.centered}>
                {label}
              </AppText>
            </Pressable>
          ))}
        </View>
      </View>
    </View>
  );
}

function BusinessBranchCard({
  branch,
  serviceCount,
  open,
}: {
  branch: PublicBranch;
  serviceCount?: number;
  open: () => void;
}) {
  const { colors, motion, radius, sizes, space } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View services at ${branch.name}, ${branch.address}, ${branch.city}`}
      onPress={open}
      style={({ pressed }) => [
        styles.branch,
        {
          padding: space[16],
          gap: space[12],
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <View style={[styles.row, { gap: space[12], alignItems: 'flex-start' }]}>
        <View
          style={[
            styles.icon,
            {
              width: sizes.brandMark,
              height: sizes.brandMark,
              borderRadius: radius.control,
              backgroundColor: colors.primarySoft,
            },
          ]}
        >
          <MapPinIcon
            size={sizes.icon}
            color={colors.primary}
            accessible={false}
          />
        </View>
        <View style={[styles.grow, { gap: space[4] }]}>
          <AppText variant="subtitle">{branch.name}</AppText>
          <AppText variant="meta" color="muted">
            {branch.address} · {branch.city}
          </AppText>
        </View>
        <ArrowRightIcon
          size={sizes.smallIcon}
          color={colors.primary}
          accessible={false}
        />
      </View>
      <View style={[styles.wrap, { columnGap: space[12], rowGap: space[8] }]}>
        <BranchRating rating={branch.rating} />
        {serviceCount !== undefined ? (
          <AppText variant="meta" color="muted">
            {serviceCount} {serviceCount === 1 ? 'service' : 'services'}
          </AppText>
        ) : null}
        <AppText variant="label" color="primary" style={styles.action}>
          View services
        </AppText>
      </View>
    </Pressable>
  );
}

export function BusinessProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'BusinessProfile'>) {
  const { businessId } = route.params;
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const profile = useQuery({
    queryKey: ['discovery', 'business', businessId],
    queryFn: ({ signal }) => discoveryApi.business(businessId, signal),
  });
  const visibleProfile = isUnavailable(profile.error)
    ? undefined
    : profile.data;
  const companyId = visibleProfile?.company.id;
  const company = useQuery({
    queryKey: ['discovery', 'company', companyId],
    queryFn: ({ signal }) => discoveryApi.company(companyId!, signal),
    enabled: !!companyId,
  });
  const page = usePublicPage(
    ['business-branches', businessId],
    (cursor, signal) =>
      discoveryApi.businessBranches(businessId, cursor, signal),
    !!visibleProfile,
  );
  const metadata = useCompanyBranches(
    companyId ?? '',
    visibleProfile?.type,
    undefined,
    !!visibleProfile,
  );
  const unavailable = [
    profile.error,
    page.error,
    company.error,
    metadata.error,
  ].find(isUnavailable);
  const business = unavailable ? undefined : visibleProfile;
  const branches = useMemo(
    () =>
      distinctBranches(page.items).filter(
        branch =>
          branch.business.id === businessId && branch.company.id === companyId,
      ),
    [businessId, companyId, page.items],
  );
  const metadataById = new Map(
    metadata.items
      .filter(branch => branch.business.id === businessId)
      .map(branch => [branch.id, branch]),
  );
  const summary = metadata.data?.pages.at(-1)?.summary;
  const branchCount =
    summary && visibleProfile
      ? visibleProfile.type === 'PLUMBING'
        ? summary.plumbing
        : summary.electrical
      : page.isSuccess && !page.hasNextPage
      ? branches.length
      : undefined;

  function openBranch(branchId: string) {
    const branch = branches.find(item => item.id === branchId);
    if (!business || !branch) return;
    navigation.push('InquiryServices', {
      companyId: branch.company.id,
      businessId: branch.business.id,
      branchId: branch.id,
      browse: true,
    });
  }

  function retryProfile() {
    profile.refetch();
    if (companyId) {
      company.refetch();
      metadata.refetch();
      page.refetch();
    }
  }

  return (
    <PublicList
      items={business ? branches : []}
      identify={item => item.id}
      render={({ item }) => (
        <BusinessBranchCard
          branch={item}
          serviceCount={metadataById.get(item.id)?.serviceCount}
          open={() => openBranch(item.id)}
        />
      )}
      header={
        <View style={{ gap: space[16] }}>
          <BackHeader
            title="Business profile"
            inline
            titleVariant="title"
            onBack={navigation.goBack}
          />
          {!online ? <OfflineBanner /> : null}
          <RequestState
            pending={profile.isPending && online}
            error={unavailable ?? profile.error}
            retry={retryProfile}
            label="business profile"
          />
          {business ? (
            <>
              <BusinessOverview
                business={business}
                cover={company.data?.cover ?? null}
                logo={company.data ? company.data.logo : business.company.logo}
                branchCount={branchCount}
                openCompany={() =>
                  navigation.navigate('CompanyProfile', {
                    companyId: business.company.id,
                  })
                }
              />
              {company.isError ? (
                <RequestState
                  pending={false}
                  error={company.error}
                  label="company images"
                  retry={() => {
                    company.refetch();
                  }}
                />
              ) : null}
              {branches.length ? (
                <CompanyBranchMap
                  compact
                  items={branches}
                  selectedId=""
                  select={openBranch}
                  online={online}
                />
              ) : null}
              {page.hasNextPage && branches.length ? (
                <AppText variant="meta" color="muted">
                  Map shows {branches.length} loaded locations. Load more
                  branches below.
                </AppText>
              ) : null}
              <View style={{ gap: space[4] }}>
                <View
                  style={[
                    styles.wrap,
                    { justifyContent: 'space-between', gap: space[8] },
                  ]}
                >
                  <SectionHeader title="Available branches" />
                  {branchCount !== undefined ? (
                    <AppText variant="meta" color="muted">
                      {branchCount}{' '}
                      {branchCount === 1 ? 'location' : 'locations'}
                    </AppText>
                  ) : null}
                </View>
                <AppText variant="meta" color="muted">
                  Choose a branch to view its services.
                </AppText>
              </View>
            </>
          ) : null}
        </View>
      }
      empty={
        business ? (
          <View style={{ gap: space[12] }}>
            <RequestState
              pending={page.isPending && online}
              error={page.error}
              retry={() => {
                page.refetch();
              }}
              label="available branches"
            />
            {page.isSuccess ? (
              <EmptyState
                title="No available branches"
                message="Return to the company profile to browse its other businesses."
              />
            ) : null}
          </View>
        ) : undefined
      }
      footer={
        business ? (
          <View style={{ gap: space[16] }}>
            {branches.length && !page.isFetchNextPageError ? (
              <RequestState
                pending={false}
                error={page.error}
                retry={() => {
                  page.refetch();
                }}
                label="available branches"
              />
            ) : null}
            {metadata.isError && !isUnavailable(metadata.error) ? (
              <RequestState
                pending={false}
                error={metadata.error}
                retry={() => {
                  metadata.refetch();
                }}
                label="branch counts"
              />
            ) : null}
            <PageFooter
              more={page.hasNextPage}
              pending={page.isFetchingNextPage}
              failed={page.isFetchNextPageError}
              load={() => {
                page.fetchNextPage();
                if (metadata.hasNextPage && !metadata.isFetchingNextPage)
                  metadata.fetchNextPage();
              }}
            />
            <ReportLink
              target={{
                targetType: 'BUSINESS',
                targetId: business.id,
                title: business.name,
              }}
            />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  cover: { width: '100%' },
  overview: { borderWidth: 1, overflow: 'hidden' },
  category: { position: 'absolute' },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  grow: { flex: 1, minWidth: 0 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  shortcut: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  centered: { textAlign: 'center' },
  branch: { borderWidth: 1 },
  action: { marginLeft: 'auto' },
});
