import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  Building2Icon,
  ChevronRightIcon,
  MapPinIcon,
  WrenchIcon,
} from '../../components/icons';
import { SelectField } from '../../components/SelectField';
import { Card } from '../../components/Surfaces';
import { SearchField } from '../../components/TextField';
import {
  EmptyState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  discoveryApi,
  type PublicBranch,
  type PublicService,
} from '../discovery/discoveryApi';
import type { ExploreStack } from '../discovery/navigation';
import {
  BackHeader,
  formattedPrice,
  PageFooter,
  PublicPhoto,
  PublicList,
  RequestState,
  ServiceCard,
  typeLabels,
  isUnavailable,
} from '../discovery/parts';
import { usePublicBranch, usePublicPage } from '../discovery/queries';
import type { InquirySelection } from './inquiryApi';
import { InquiryHeading, InquiryIdentity, InquiryRow } from './InquiryVisuals';
import { ChatHeader } from './parts';

export function selectedOffering(
  branch: PublicBranch,
  service: PublicService,
): InquirySelection {
  return {
    image: service.image,
    logo: branch.company.logo,
    city: branch.city,
    companyId: branch.company.id,
    businessId: branch.business.id,
    branchId: branch.id,
    serviceId: service.serviceId,
    branchServiceId: service.branchServiceId,
    offering: {
      companyName: branch.company.name,
      businessName: branch.business.name,
      branchName: branch.name,
      serviceName: service.name,
      price: service.effectivePrice,
    },
  };
}

export function InquiryBranches({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'InquiryBranches'>) {
  const { companyId } = route.params;
  const [selected, setSelected] = useState('');
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const company = useQuery({
    queryKey: ['discovery', 'company', companyId],
    queryFn: ({ signal }) => discoveryApi.company(companyId, signal),
  });
  const published = isUnavailable(company.error) ? undefined : company.data;
  const businesses = published?.businesses ?? [];
  const business =
    businesses.find(item => item.id === selected) ?? businesses[0];
  const page = usePublicPage(
    ['business-branches', business?.id],
    (cursor, signal) =>
      discoveryApi.businessBranches(business!.id, cursor, signal),
    !!business,
  );
  const branches = isUnavailable(page.error)
    ? []
    : page.items.filter(
        item =>
          item.company.id === companyId && item.business.id === business?.id,
      );
  function refresh() {
    company.refetch();
    if (business) page.refetch();
  }
  return (
    <PublicList
      items={branches}
      identify={item => item.id}
      heading={
        <ChatHeader
          title="Message company"
          onBack={navigation.goBack}
          compact
        />
      }
      header={
        <View style={{ gap: space[16] }}>
          <InquiryHeading
            title="Choose a branch"
            description="Select the location you want to contact."
          />
          {!online ? <OfflineBanner /> : null}
          {published ? (
            <InquiryIdentity
              title={published.name}
              detail={published.address}
              icon={Building2Icon}
            />
          ) : null}
          {business ? (
            <SelectField
              label="Business"
              value={business.id}
              onChange={setSelected}
              options={businesses.map(item => ({
                value: item.id,
                label: item.name,
              }))}
            />
          ) : null}
          {branches.length ? (
            <AppText variant="subtitle" accessibilityRole="header">
              Available branches
            </AppText>
          ) : null}
          <RequestState
            label="available branches"
            pending={online && (business ? page.isPending : company.isPending)}
            error={
              company.error ?? (page.isFetchNextPageError ? null : page.error)
            }
            retry={refresh}
          />
        </View>
      }
      render={({ item }) => (
        <InquiryRow
          label={`Select branch ${item.name}`}
          hint={item.address}
          title={item.name}
          icon={MapPinIcon}
          onPress={() =>
            navigation.push('InquiryServices', {
              companyId,
              businessId: item.business.id,
              branchId: item.id,
            })
          }
        >
          <AppText variant="meta" color="muted">
            {item.address}
          </AppText>
        </InquiryRow>
      )}
      empty={
        (published && !businesses.length) ||
        (page.isSuccess && !branches.length) ? (
          <EmptyState
            title="No available branches"
            message="Choose another business or company."
          />
        ) : undefined
      }
      footer={
        <PageFooter
          more={page.hasNextPage}
          pending={page.isFetchingNextPage}
          failed={page.isFetchNextPageError}
          load={() => {
            page.fetchNextPage();
          }}
        />
      }
    />
  );
}

export function InquiryServices({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'InquiryServices'>) {
  const { branchId, companyId, businessId, browse } = route.params;
  const { colors, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const grid = !browse && width >= 350 && fontScale <= 1.3;
  const online = useSession(state => state.online);
  const [searchText, setSearchText] = useState('');
  const [submittedSearch, setSubmittedSearch] = useState('');
  const typedSearch = browse ? searchText.trim().toLowerCase() : '';
  const search = typedSearch ? submittedSearch : '';
  const typing = search !== typedSearch;
  useEffect(() => {
    if (!typing) return;
    const timeout = setTimeout(() => setSubmittedSearch(typedSearch), 250);
    return () => clearTimeout(timeout);
  }, [typedSearch, typing]);
  const profile = usePublicBranch(branchId);
  const branch =
    !isUnavailable(profile.error) &&
    profile.data?.company.id === companyId &&
    profile.data.business.id === businessId
      ? profile.data
      : undefined;
  const page = usePublicPage(
    ['branch-services', branchId, ...(search ? [search] : [])],
    (cursor, signal) =>
      discoveryApi.branchServices(branchId, cursor, signal, search),
    !!branch && !typing,
  );
  const services =
    branch && !typing && !isUnavailable(page.error)
      ? page.items.filter(
          item =>
            item.companyId === companyId &&
            item.businessId === businessId &&
            item.branchId === branchId,
        )
      : [];
  const branchSummary = branch ? (
    !browse ? (
      <InquiryIdentity
        title={branch.name}
        detail={`${branch.company.name} · ${branch.business.name}`}
        icon={MapPinIcon}
      />
    ) : (
      <Card
        style={{
          backgroundColor: colors.primarySoft,
          borderColor: colors.primary,
        }}
      >
        <AppText variant="label" color="primary">
          Selected branch
        </AppText>
        <View style={[styles.row, { gap: space[8] }]}>
          <View style={styles.fill}>
            <AppText variant="subtitle">{branch.name}</AppText>
            <AppText color="muted" variant="meta">
              {`${typeLabels[branch.business.type]} · ${branch.city}, ${
                branch.countryCode
              }`}
            </AppText>
          </View>
          <Button
            label="Map"
            accessibilityLabel={`Show ${branch.name} on map`}
            variant="secondary"
            icon={MapPinIcon}
            style={{
              borderColor: colors.primary,
              paddingHorizontal: space[8],
            }}
            onPress={() => {
              Keyboard.dismiss();
              navigation.push('CompanyProfile', {
                companyId,
                selectedBranchId: branch.id,
                openMapAtBranch: true,
              });
            }}
          />
        </View>
      </Card>
    )
  ) : null;
  return (
    <PublicList
      items={services}
      columns={grid ? 2 : 1}
      grouped={browse}
      identify={item => item.branchServiceId}
      heading={
        browse ? (
          <BackHeader
            title={branch?.company.name ?? 'Branch services'}
            onBack={navigation.goBack}
            inline
          />
        ) : (
          <ChatHeader
            title="Message company"
            onBack={navigation.goBack}
            compact
          />
        )
      }
      header={
        <View style={{ gap: space[12] }}>
          {!browse ? (
            <InquiryHeading
              title="Choose a service"
              description="See what’s available at this branch."
            />
          ) : null}
          {browse ? (
            <AppText variant="title" accessibilityRole="header">
              Choose a service
            </AppText>
          ) : null}
          {!online ? <OfflineBanner /> : null}
          {branchSummary}
          {browse && branch ? (
            <SearchField
              label="Search services"
              hideLabel
              placeholder="Search services"
              value={searchText}
              onChangeText={value => {
                setSearchText(value);
                if (!value.trim()) setSubmittedSearch('');
              }}
              onSubmitEditing={() => setSubmittedSearch(typedSearch)}
              autoCorrect={false}
              maxLength={120}
            />
          ) : null}
          {branch && services.length ? (
            <View style={[styles.summaryRow, { gap: space[8] }]}>
              <AppText variant="subtitle" accessibilityRole="header">
                Available services
              </AppText>
              {browse ? (
                <AppText variant="meta" color="muted">
                  {services.length}{' '}
                  {services.length === 1 ? 'service' : 'services'}
                  {page.hasNextPage ? ' shown' : ''}
                </AppText>
              ) : null}
            </View>
          ) : null}
          {typing && online ? (
            <LoadingState label="Searching services" />
          ) : null}
          <RequestState
            label="available services"
            pending={
              online &&
              !typing &&
              (profile.isPending || (!!branch && page.isPending))
            }
            error={
              profile.error ??
              (typing || page.isFetchNextPageError ? null : page.error)
            }
            retry={() => {
              profile.refetch();
              if (branch) page.refetch();
            }}
          />
          {profile.isSuccess && !branch ? (
            <UnavailableState
              title="Branch unavailable"
              message="Choose a current branch from the company’s public profile."
            />
          ) : null}
        </View>
      }
      render={({ item, index }) =>
        branch ? (
          browse ? (
            <ServiceCard
              service={item}
              dense
              grouped={{
                first: index === 0,
                last: index === services.length - 1,
              }}
              open={() => {
                Keyboard.dismiss();
                navigation.push('ServiceDetail', {
                  branchId,
                  serviceId: item.serviceId,
                });
              }}
            />
          ) : (
            <InquiryServiceTile
              service={item}
              grid={grid}
              open={() =>
                navigation.push('NewInquiry', {
                  ...selectedOffering(branch, item),
                  forceNew: route.params.forceNew,
                })
              }
            />
          )
        ) : null
      }
      empty={
        branch &&
        !typing &&
        page.isSuccess &&
        !page.isError &&
        !services.length ? (
          search ? (
            <View style={{ gap: space[8] }}>
              <EmptyState
                title="No matching services"
                message="Try a different service name."
              />
              <Button
                label="Clear search"
                variant="secondary"
                onPress={() => {
                  setSearchText('');
                  setSubmittedSearch('');
                }}
              />
            </View>
          ) : (
            <EmptyState
              title="No available services"
              message="Choose another branch to see its services."
            />
          )
        ) : undefined
      }
      footer={
        <View style={{ gap: space[8] }}>
          <PageFooter
            more={!!branch && !typing && page.hasNextPage}
            pending={!typing && page.isFetchingNextPage}
            failed={!typing && page.isFetchNextPageError}
            load={() => {
              page.fetchNextPage();
            }}
          />
          {browse && branch ? (
            <Button
              label="View branch details"
              variant="secondary"
              onPress={() => navigation.push('BranchProfile', { branchId })}
            />
          ) : null}
        </View>
      }
    />
  );
}

function InquiryServiceTile({
  service,
  grid,
  open,
}: {
  service: PublicService;
  grid: boolean;
  open: () => void;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  const price = formattedPrice(service.effectivePrice);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Select service ${service.name}`}
      accessibilityHint={price}
      onPress={open}
      style={({ pressed }) => [
        styles.serviceTile,
        grid && styles.gridTile,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.card,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <PublicPhoto
        media={service.image}
        title={service.name + ' photo'}
        edgeToEdge
        aspectRatio={grid ? 1.27 : 2.2}
        placeholder={WrenchIcon}
      />
      <View style={{ gap: space[8], padding: space[12] }}>
        <View style={[styles.row, { gap: space[4] }]}>
          <AppText variant="label" style={styles.fill}>
            {service.name}
          </AppText>
          <ChevronRightIcon
            accessible={false}
            size={sizes.smallIcon}
            color={colors.primary}
          />
        </View>
        <AppText variant="label" color="primary">
          {price}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  serviceTile: { borderWidth: 1, overflow: 'hidden' },
  gridTile: { flex: 1, maxWidth: '50%' },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
