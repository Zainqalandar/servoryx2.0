import React, { useEffect, useState } from 'react';
import { Keyboard, StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MapPinIcon } from '../../components/icons';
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
  BranchCard,
  PageFooter,
  PublicList,
  RequestState,
  ServiceCard,
  typeLabels,
  isUnavailable,
} from '../discovery/parts';
import { usePublicBranch, usePublicPage } from '../discovery/queries';
import type { InquirySelection } from './inquiryApi';

export function selectedOffering(
  branch: PublicBranch,
  service: PublicService,
): InquirySelection {
  return {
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
      header={
        <View style={{ gap: space[12] }}>
          <BackHeader title="Choose a branch" onBack={navigation.goBack} />
          {!online ? <OfflineBanner /> : null}
          {published ? (
            <AppText variant="subtitle">{published.name}</AppText>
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
        <BranchCard
          branch={item}
          action="Select branch"
          open={() =>
            navigation.push('InquiryServices', {
              companyId,
              businessId: item.business.id,
              branchId: item.id,
            })
          }
        />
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
    <Card
      style={
        browse
          ? { backgroundColor: colors.primarySoft, borderColor: colors.primary }
          : undefined
      }
    >
      {browse ? (
        <AppText variant="label" color="primary">
          Selected branch
        </AppText>
      ) : null}
      <View style={[styles.row, { gap: space[8] }]}>
        <View style={styles.fill}>
          <AppText variant="subtitle">{branch.name}</AppText>
          <AppText color="muted" variant="meta">
            {browse
              ? `${typeLabels[branch.business.type]} · ${branch.city}, ${
                  branch.countryCode
                }`
              : `${branch.company.name} · ${branch.business.name}`}
          </AppText>
        </View>
        {browse ? (
          <Button
            label="Map"
            accessibilityLabel={`Show ${branch.name} on map`}
            variant="secondary"
            icon={MapPinIcon}
            style={{ borderColor: colors.primary, paddingHorizontal: space[8] }}
            onPress={() => {
              Keyboard.dismiss();
              navigation.push('CompanyProfile', {
                companyId,
                selectedBranchId: branch.id,
                openMapAtBranch: true,
              });
            }}
          />
        ) : null}
      </View>
    </Card>
  ) : null;
  return (
    <PublicList
      items={services}
      grouped={browse}
      identify={item => item.branchServiceId}
      heading={
        browse ? (
          <BackHeader
            title={branch?.company.name ?? 'Branch services'}
            onBack={navigation.goBack}
            inline
          />
        ) : undefined
      }
      header={
        <View style={{ gap: space[12] }}>
          {!browse ? (
            <BackHeader title="Choose a service" onBack={navigation.goBack} />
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
          {browse && branch && services.length ? (
            <View style={[styles.summaryRow, { gap: space[8] }]}>
              <AppText variant="subtitle" accessibilityRole="header">
                Available services
              </AppText>
              <AppText variant="meta" color="muted">
                {services.length}{' '}
                {services.length === 1 ? 'service' : 'services'}
                {page.hasNextPage ? ' shown' : ''}
              </AppText>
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
          <ServiceCard
            service={item}
            action={browse ? 'View service' : 'Select service'}
            dense={browse}
            grouped={
              browse
                ? { first: index === 0, last: index === services.length - 1 }
                : undefined
            }
            open={() => {
              Keyboard.dismiss();
              if (browse)
                navigation.push('ServiceDetail', {
                  branchId,
                  serviceId: item.serviceId,
                });
              else
                navigation.push('NewInquiry', selectedOffering(branch, item));
            }}
          />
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

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  summaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
});
