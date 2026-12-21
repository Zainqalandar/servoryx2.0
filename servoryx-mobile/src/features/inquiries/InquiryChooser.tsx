import React, { useState } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import {
  Building2Icon,
  ChevronRightIcon,
  MapPinIcon,
  WrenchIcon,
} from '../../components/icons';
import { SelectField } from '../../components/SelectField';
import {
  EmptyState,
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
  formattedPrice,
  PageFooter,
  PublicPhoto,
  PublicList,
  RequestState,
  isUnavailable,
} from '../discovery/parts';
import { BranchCatalogueScreen } from '../discovery/BranchCatalogueScreen';
import { useBranchServices } from '../discovery/useBranchServices';
import { usePublicPage } from '../discovery/queries';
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

type ServicesProps = NativeStackScreenProps<ExploreStack, 'InquiryServices'>;

export function InquiryServices(props: ServicesProps) {
  return props.route.params.browse ? (
    <BranchCatalogueScreen {...props} />
  ) : (
    <InquiryServicePicker {...props} />
  );
}

function InquiryServicePicker({ route, navigation }: ServicesProps) {
  const { space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const grid = width >= 350 && fontScale <= 1.3;
  const online = useSession(state => state.online);
  const { profile, branch, page, services, error, retry } = useBranchServices(
    route.params,
  );
  return (
    <PublicList
      items={services}
      columns={grid ? 2 : 1}
      identify={item => item.branchServiceId}
      heading={
        <ChatHeader
          title="Message company"
          onBack={navigation.goBack}
          compact
        />
      }
      header={
        <View style={{ gap: space[12] }}>
          <InquiryHeading
            title="Choose a service"
            description="See what’s available at this branch."
          />
          {!online ? <OfflineBanner /> : null}
          {branch ? (
            <InquiryIdentity
              title={branch.name}
              detail={branch.company.name + ' · ' + branch.business.name}
              icon={MapPinIcon}
            />
          ) : null}
          {services.length ? (
            <AppText variant="subtitle" accessibilityRole="header">
              Available services
            </AppText>
          ) : null}
          <RequestState
            label="available services"
            pending={
              online && (profile.isPending || (!!branch && page.isPending))
            }
            error={error}
            retry={retry}
          />
          {profile.isSuccess && !branch ? (
            <UnavailableState
              title="Branch unavailable"
              message="Choose a current branch from the company’s public profile."
            />
          ) : null}
        </View>
      }
      render={({ item }) =>
        branch ? (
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
        ) : null
      }
      empty={
        branch && page.isSuccess && !services.length ? (
          <EmptyState
            title="No available services"
            message="Choose another branch to see its services."
          />
        ) : undefined
      }
      footer={
        <PageFooter
          more={!!branch && page.hasNextPage}
          pending={page.isFetchingNextPage}
          failed={page.isFetchNextPageError}
          load={() => page.fetchNextPage()}
        />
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
});
