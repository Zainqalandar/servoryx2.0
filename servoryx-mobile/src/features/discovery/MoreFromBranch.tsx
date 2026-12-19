import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { ErrorState, LoadingState } from '../../components/States';
import { Divider } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  discoveryApi,
  type PublicBranch,
  type PublicService,
} from './discoveryApi';
import { formattedPrice, isUnavailable, PublicPhoto } from './parts';

function OfferingTile({
  service,
  width,
  onPress,
}: {
  service: PublicService;
  width: number;
  onPress: () => void;
}) {
  const { colors, motion, radius, space } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View service ${service.name}, ${formattedPrice(service.effectivePrice)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          width,
          padding: space[8],
          gap: space[8],
          borderColor: colors.border,
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <PublicPhoto
        media={service.image}
        title={`${service.name} photo`}
        aspectRatio={1.55}
        subtle
      />
      <View style={{ gap: space[4], paddingHorizontal: space[4], paddingBottom: space[4] }}>
        <AppText variant="subtitle" numberOfLines={2} ellipsizeMode="tail">
          {service.name}
        </AppText>
        <AppText variant="subtitle" color="primary" numberOfLines={1}>
          {formattedPrice(service.effectivePrice)}
        </AppText>
      </View>
    </Pressable>
  );
}

export function MoreFromBranch({
  branch,
  current,
  openService,
  viewAll,
}: {
  branch: PublicBranch;
  current: PublicService;
  openService: (serviceId: string) => void;
  viewAll: () => void;
}) {
  const { sizes, space } = useAppTheme();
  const { width } = useWindowDimensions();
  const online = useSession(state => state.online);
  const page = useQuery({
    queryKey: ['discovery', 'more-from-branch', branch.id],
    queryFn: ({ signal }) => discoveryApi.branchServices(branch.id, null, signal),
    enabled: online,
    staleTime: 30_000,
  });
  const services = (page.data?.items ?? [])
    .filter(item =>
      item.branchServiceId !== current.branchServiceId &&
      item.branchId === branch.id &&
      item.businessId === branch.business.id &&
      item.companyId === branch.company.id,
    )
    .slice(0, 4);
  if (isUnavailable(page.error) || (page.isSuccess && !services.length))
    return null;

  const tileWidth = Math.min(250, Math.max(200, width * 0.56));
  return (
    <View style={{ gap: space[16] }}>
      <Divider />
      <View style={[styles.heading, { gap: space[8] }]}>
        <AppText
          variant="section"
          accessibilityRole="header"
          style={styles.headingText}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          More from {branch.name}
        </AppText>
        {services.length ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View all services at ${branch.name}`}
            onPress={viewAll}
            style={[
              styles.viewAll,
              { minHeight: sizes.touch, paddingHorizontal: space[8] },
            ]}
          >
            <AppText variant="label" color="primary">View all</AppText>
          </Pressable>
        ) : null}
      </View>
      {services.length ? (
        <ScrollView
          horizontal
          nestedScrollEnabled
          directionalLockEnabled
          showsHorizontalScrollIndicator={false}
          accessibilityLabel={`More services from ${branch.name}`}
          contentContainerStyle={{ gap: space[12], paddingRight: space[8] }}
        >
          {services.map(item => (
            <OfferingTile
              key={item.branchServiceId}
              service={item}
              width={tileWidth}
              onPress={() => openService(item.serviceId)}
            />
          ))}
        </ScrollView>
      ) : page.isPending && online ? (
        <LoadingState label="Loading more services" />
      ) : page.error ? (
        <ErrorState
          title="Could not load more services"
          message="Check your connection and try again."
          onRetry={() => page.refetch()}
        />
      ) : (
        <AppText variant="meta" color="muted">
          Connect to see more services from this branch.
        </AppText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center' },
  headingText: { flex: 1, minWidth: 0 },
  tile: { borderWidth: 1, overflow: 'hidden' },
  viewAll: { justifyContent: 'center' },
});
