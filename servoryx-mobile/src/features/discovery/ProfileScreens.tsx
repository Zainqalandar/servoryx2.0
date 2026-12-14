import { ReportLink } from '../admin/ReportLinks';
import React from 'react';
import { ShowcaseLink } from '../showcase/ShowcaseLink';

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import type { ReviewTarget } from '../reviews/reviewApi';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ArrowRightIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { EmptyState, OfflineBanner } from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSession } from '../../services/session';
import { selectedOffering } from '../inquiries/InquiryChooser';
import { discoveryApi, type PublicBranch, type Rating } from './discoveryApi';
import type { ExploreStack } from './navigation';
import {
  BackHeader,
  BranchCard,
  formattedPrice,
  isUnavailable,
  PageFooter,
  PublicContact,
  PublicList,
  PublicPhoto,
  ratingLabel,
  RequestState,
  ServiceCard,
  typeLabels,
} from './parts';
import { usePublicBranch, usePublicPage } from './queries';

const weekdays = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function Reviews({ rating, target }: { rating: Rating; target: ReviewTarget }) {
  const { space } = useAppTheme();
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <View style={{ gap: space[8] }}>
      <SectionHeader title="Reviews" />
      {rating.count === 0 ? (
        <AppText color="muted">No published reviews yet.</AppText>
      ) : null}
      <Button
        label="View reviews"
        variant="secondary"
        onPress={() => navigation.navigate('PublicReviews', target)}
      />
    </View>
  );
}

function Hours({ branch }: { branch: PublicBranch }) {
  const { space } = useAppTheme();
  return (
    <Card>
      <SectionHeader
        title="Working hours"
        description={branch.timezone + ' · Local time'}
      />
      {[...branch.workingHours]
        .sort((a, b) => a.weekday - b.weekday)
        .map(day => (
          <View
            key={day.weekday}
            style={[styles.hours, { columnGap: space[16], rowGap: space[4] }]}
          >
            <AppText variant="label">{weekdays[day.weekday]}</AppText>
            <AppText color="muted" variant="meta" style={styles.periods}>
              {day.intervals.length
                ? day.intervals
                    .map(
                      period =>
                        period.open +
                        '–' +
                        period.close +
                        (period.overnight ? ' (next day)' : ''),
                    )
                    .join('\n')
                : 'Closed'}
            </AppText>
          </View>
        ))}
    </Card>
  );
}

export function CompanyProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'CompanyProfile'>) {
  const { companyId } = route.params;
  const query = useQuery({
    queryKey: ['discovery', 'company', companyId],
    queryFn: ({ signal }) => discoveryApi.company(companyId, signal),
  });
  const company = isUnavailable(query.error) ? undefined : query.data;
  const online = useSession(state => state.online);
  return (
    <Screen bottomInset={false}>
      <BackHeader
        title={company?.name ?? 'Company profile'}
        onBack={navigation.goBack}
      />
      {!online ? <OfflineBanner /> : null}
      <RequestState
        pending={online && query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
        label="company profile"
      />
      {company ? (
        <>
          <PublicPhoto
            key={company.cover?.assetId ?? company.logo?.assetId}
            media={company.cover ?? company.logo}
            title={company.name + ' company photo'}
          />
          <Card>
            <StatusBadge label="Verified company" verified tone="success" />
            <AppText color="primary">{ratingLabel(company.rating)}</AppText>
            <AppText variant="subtitle">
              {company.employeeCount}{' '}
              {company.employeeCount === 1 ? 'employee' : 'employees'}
            </AppText>
            <AppText color="muted">{company.description}</AppText>
            <Button
              label="Contact company"
              onPress={() => navigation.push('InquiryBranches', { companyId })}
            />
          </Card>
          <Card>
            <SectionHeader title="Contact" />
            <AppText>{company.address}</AppText>
            <PublicContact
              phone={company.contactPhone}
              email={company.contactEmail}
            />
          </Card>
          <SectionHeader title="Businesses" />
          {company.businesses.map(value => (
            <Button
              key={value.id}
              label={`${value.name} · ${typeLabels[value.type]}`}
              variant="secondary"
              icon={ArrowRightIcon}
              onPress={() =>
                navigation.push('BusinessProfile', { businessId: value.id })
              }
            />
          ))}
          <ShowcaseLink
            label="View company portfolio"
            target={{
              kind: 'portfolio',
              scope: 'COMPANY',
              targetId: company.id,
            }}
          />
          <Reviews
            rating={company.rating}
            target={{ scope: 'COMPANY', id: company.id }}
          />
          <ReportLink target={{ targetType: 'COMPANY', targetId: company.id, title: company.name }} />
        </>
      ) : null}
    </Screen>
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
  const page = usePublicPage(
    ['business-branches', businessId],
    (cursor, signal) =>
      discoveryApi.businessBranches(businessId, cursor, signal),
    !!profile.data && !isUnavailable(profile.error),
  );
  const unavailable = isUnavailable(profile.error) || isUnavailable(page.error);
  const business = unavailable ? undefined : profile.data;

  return (
    <PublicList
      items={business ? page.items : []}
      identify={item => item.id}
      render={({ item }) => (
        <BranchCard
          branch={item}
          open={() => navigation.push('BranchProfile', { branchId: item.id })}
        />
      )}
      header={
        <View style={{ gap: space[16] }}>
          <BackHeader
            title={business?.name ?? 'Business profile'}
            onBack={navigation.goBack}
          />
          {!online ? <OfflineBanner /> : null}
          <RequestState
            pending={profile.isPending && online}
            error={isUnavailable(page.error) ? page.error : profile.error}
            retry={() => {
              profile.refetch();
            }}
            label="business profile"
          />
          {business ? (
            <>
              <Card>
                <StatusBadge label={typeLabels[business.type]} />
                <AppText color="primary">
                  {ratingLabel(business.rating)}
                </AppText>
                <AppText color="muted">{business.description}</AppText>
                <Button
                  label={business.company.name}
                  accessibilityLabel={`View company ${business.company.name}`}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('CompanyProfile', {
                      companyId: business.company.id,
                    })
                  }
                />
              </Card>
              <SectionHeader title="Available branches" />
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
              label="available branches"
              retry={() => {
                page.refetch();
              }}
            />
            {page.isSuccess ? (
              <EmptyState
                title="No available branches"
                message="Return to search to browse other businesses."
              />
            ) : null}
          </View>
        ) : undefined
      }
      footer={
        business ? (
          <View style={{ gap: space[20] }}>
            {page.items.length && !page.isFetchNextPageError ? (
              <RequestState
                pending={false}
                error={page.error}
                label="available branches"
                retry={() => {
                  page.refetch();
                }}
              />
            ) : null}
            <PageFooter
              more={page.hasNextPage}
              pending={page.isFetchingNextPage}
              failed={page.isFetchNextPageError}
              load={() => {
                page.fetchNextPage();
              }}
            />
            <ShowcaseLink
              label="View products"
              target={{
                kind: 'products',
                scope: 'BUSINESS',
                targetId: business.id,
              }}
            />
            <ShowcaseLink
              label="View portfolio"
              target={{
                kind: 'portfolio',
                scope: 'BUSINESS',
                targetId: business.id,
              }}
            />
            <Reviews
              rating={business.rating}
              target={{ scope: 'BUSINESS', id: business.id }}
            />
            <ReportLink target={{ targetType: 'BUSINESS', targetId: business.id, title: business.name }} />
          </View>
        ) : undefined
      }
    />
  );
}

export function BranchProfileScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'BranchProfile'>) {
  const { branchId } = route.params;
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
  const profile = usePublicBranch(branchId);
  const page = usePublicPage(
    ['branch-services', branchId],
    (cursor, signal) => discoveryApi.branchServices(branchId, cursor, signal),
    !!profile.data && !isUnavailable(profile.error),
  );
  const unavailable = isUnavailable(profile.error) || isUnavailable(page.error);
  const branch = unavailable ? undefined : profile.data;
  return (
    <PublicList
      items={branch ? page.items : []}
      identify={item => item.branchServiceId}
      render={({ item }) => (
        <ServiceCard
          service={item}
          open={() =>
            navigation.push('ServiceDetail', {
              branchId,
              serviceId: item.serviceId,
            })
          }
        />
      )}
      header={
        <View style={{ gap: space[16] }}>
          <BackHeader
            title={branch?.name ?? 'Branch profile'}
            onBack={navigation.goBack}
          />
          {!online ? <OfflineBanner /> : null}
          <RequestState
            pending={online && profile.isPending}
            error={isUnavailable(page.error) ? page.error : profile.error}
            retry={() => {
              profile.refetch();
            }}
            label="branch profile"
          />
          {branch ? (
            <>
              <Card>
                <StatusBadge label="Verified company" verified tone="success" />
                <AppText>{branch.address}</AppText>
                <AppText variant="meta" color="muted">
                  {branch.city}, {branch.countryCode}
                </AppText>
                <AppText color="primary">{ratingLabel(branch.rating)}</AppText>
                <Button
                  label={branch.company.name}
                  accessibilityLabel={`View company ${branch.company.name}`}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('CompanyProfile', {
                      companyId: branch.company.id,
                    })
                  }
                />
                <Button
                  label={branch.business.name}
                  accessibilityLabel={`View business ${branch.business.name}`}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('BusinessProfile', {
                      businessId: branch.business.id,
                    })
                  }
                />
                <Button
                  label="Choose a service"
                  onPress={() =>
                    navigation.push('InquiryServices', {
                      companyId: branch.company.id,
                      businessId: branch.business.id,
                      branchId,
                    })
                  }
                />
              </Card>
              <SectionHeader title="Available services" />
            </>
          ) : null}
        </View>
      }
      empty={
        branch ? (
          <View style={{ gap: space[12] }}>
            <RequestState
              pending={page.isPending && online}
              error={page.error}
              label="branch services"
              retry={() => {
                page.refetch();
              }}
            />
            {page.isSuccess ? (
              <EmptyState
                title="No services available"
                message="Browse another branch to find an available service."
              />
            ) : null}
          </View>
        ) : undefined
      }
      footer={
        branch ? (
          <View style={{ gap: space[20] }}>
            {page.items.length && !page.isFetchNextPageError ? (
              <RequestState
                pending={false}
                error={page.error}
                label="branch services"
                retry={() => {
                  page.refetch();
                }}
              />
            ) : null}
            <PageFooter
              more={page.hasNextPage}
              pending={page.isFetchingNextPage}
              failed={page.isFetchNextPageError}
              load={() => {
                page.fetchNextPage();
              }}
            />
            <Card>
              <SectionHeader title="Coverage" />
              <AppText>{branch.serviceAreas.join(', ')}</AppText>
            </Card>
            <Hours branch={branch} />
            <Card>
              <SectionHeader title="Branch contact" />
              <PublicContact phone={branch.contactPhone} />
            </Card>
            <ShowcaseLink
              label="View branch portfolio"
              target={{
                kind: 'portfolio',
                scope: 'BRANCH',
                targetId: branch.id,
              }}
            />
            <Reviews
              rating={branch.rating}
              target={{ scope: 'BRANCH', id: branch.id }}
            />
            <ReportLink target={{ targetType: 'BRANCH', targetId: branch.id, title: branch.name }} />
          </View>
        ) : undefined
      }
    />
  );
}

export function ServiceDetailScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'ServiceDetail'>) {
  const { branchId, serviceId } = route.params;
  const online = useSession(state => state.online);
  const selectedBranch = usePublicBranch(branchId);
  const selectedService = useQuery({
    queryKey: ['discovery', 'service', branchId, serviceId],
    queryFn: ({ signal }) => discoveryApi.service(branchId, serviceId, signal),
  });
  const error = isUnavailable(selectedBranch.error)
    ? selectedBranch.error
    : selectedService.error ?? selectedBranch.error;
  const service = isUnavailable(error) ? undefined : selectedService.data;
  const branch = isUnavailable(error) ? undefined : selectedBranch.data;
  return (
    <Screen bottomInset={false}>
      <BackHeader
        title={service?.name ?? 'Service details'}
        onBack={navigation.goBack}
      />
      {!online ? <OfflineBanner /> : null}
      <RequestState
        pending={
          online &&
          !error &&
          (selectedBranch.isPending || selectedService.isPending)
        }
        error={error}
        label="service details"
        retry={() => {
          selectedBranch.refetch();
          selectedService.refetch();
        }}
      />
      {service && branch ? (
        <>
          <PublicPhoto
            key={service.image?.assetId}
            media={service.image}
            title={service.name + ' photo'}
          />
          <Card>
            <AppText variant="label" color="primary">
              Effective price
            </AppText>
            <AppText variant="title">
              {formattedPrice(service.effectivePrice)}
            </AppText>
            <AppText color="muted">
              {branch.name} · {branch.company.name}
            </AppText>
            <AppText variant="meta" color="muted">
              {branch.address}
            </AppText>
          </Card>
          <SectionHeader title="About this service" />
          <AppText>{service.description}</AppText>
          {service.companyId === branch.company.id &&
          service.businessId === branch.business.id &&
          service.branchId === branch.id ? (
            <Button
              label="Contact company"
              onPress={() =>
                navigation.push('NewInquiry', selectedOffering(branch, service))
              }
            />
          ) : null}
          <ReportLink target={{ targetType: 'SERVICE', targetId: serviceId, contextId: branchId, title: service.name }} />
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  hours: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  periods: { flexShrink: 1 },
});
