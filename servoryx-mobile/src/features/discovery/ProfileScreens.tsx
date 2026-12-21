import { ReportLink } from '../admin/ReportLinks';
import React, { useState } from 'react';

import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import type { ReviewTarget } from '../reviews/reviewApi';
import { StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronDownIcon,
  ClockIcon,
  StarIcon,
} from '../../components/icons';
import { BottomActionBar } from '../../components/Screen';
import { EmptyState, OfflineBanner } from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSession } from '../../services/session';
import { discoveryApi, type PublicBranch } from './discoveryApi';
import { serviceTarget, type ExploreStack } from './navigation';
import {
  BackHeader,
  BranchRating,
  isUnavailable,
  PageFooter,
  PublicContact,
  PublicList,
  RequestState,
  ServiceCard,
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

function Reviews({ target }: { target: ReviewTarget }) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label="View reviews"
      variant="secondary"
      icon={StarIcon}
      onPress={() => navigation.navigate('PublicReviews', target)}
    />
  );
}

function ProfileLinks({ children }: React.PropsWithChildren) {
  const { space } = useAppTheme();
  return (
    <View style={[styles.links, { gap: space[8] }]}>
      {React.Children.map(children, child => (
        <View style={styles.link}>{child}</View>
      ))}
    </View>
  );
}

function Hours({ branch }: { branch: PublicBranch }) {
  const { space } = useAppTheme();
  const [expanded, setExpanded] = useState(false);
  const days = [...branch.workingHours].sort(
    (first, second) => first.weekday - second.weekday,
  );
  const visibleDays = expanded
    ? days
    : days.filter(day => day.intervals.length > 0).slice(0, 2);
  return (
    <View style={{ gap: space[8] }}>
      <Button
        label="Working hours"
        icon={expanded ? ChevronDownIcon : ClockIcon}
        variant="secondary"
        accessibilityState={{ expanded }}
        onPress={() => setExpanded(value => !value)}
      />
      <AppText variant="meta" color="muted">
        {branch.timezone} · Local time
      </AppText>
      {visibleDays.length ? (
        visibleDays.map(day => (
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
        ))
      ) : (
        <AppText variant="meta" color="muted">
          No opening hours listed.
        </AppText>
      )}
    </View>
  );
}

export { CompanyProfileScreen } from './CompanyProfileScreen';

export { BusinessProfileScreen } from './BusinessProfileScreen';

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
      dock={
        branch ? (
          <BottomActionBar bottomInset={false}>
            <Button
              label="Choose a service"
              disabled={page.isSuccess && page.items.length === 0}
              onPress={() =>
                navigation.push('InquiryServices', {
                  companyId: branch.company.id,
                  businessId: branch.business.id,
                  branchId,
                })
              }
            />
          </BottomActionBar>
        ) : undefined
      }
      items={branch ? page.items : []}
      identify={item => item.branchServiceId}
      render={({ item }) => (
        <ServiceCard
          service={item}
          compact
          open={() =>
            navigation.push('ServiceDetail', serviceTarget(item))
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
              <View style={{ gap: space[8] }}>
                <View style={[styles.links, { gap: space[12] }]}>
                  <StatusBadge
                    label="Verified company"
                    verified
                    tone="success"
                  />
                  <BranchRating rating={branch.rating} />
                </View>
              </View>
              <Card>
                <AppText>{branch.address}</AppText>
                <AppText variant="meta" color="muted">
                  {branch.city}, {branch.countryCode}
                </AppText>
              </Card>
              <ProfileLinks>
                <Button
                  label={branch.company.name}
                  accessibilityLabel={`View company ${branch.company.name}`}
                  variant="secondary"
                  onPress={() =>
                    navigation.push('CompanyProfile', {
                      companyId: branch.company.id,
                      selectedBranchId: branch.id,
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
              </ProfileLinks>
              <Card>
                <SectionHeader title="Coverage" />
                <AppText>{branch.serviceAreas.join(', ')}</AppText>
                <Hours branch={branch} />
                {branch.contactPhone ? (
                  <PublicContact phone={branch.contactPhone} />
                ) : null}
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
            <ProfileLinks>
              <Reviews target={{ scope: 'BRANCH', id: branch.id }} />
            </ProfileLinks>
            <ReportLink
              target={{
                targetType: 'BRANCH',
                targetId: branch.id,
                title: branch.name,
              }}
            />
          </View>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  links: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  link: { flex: 1, flexBasis: 102 },
  hours: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  periods: { flexShrink: 1 },
});
