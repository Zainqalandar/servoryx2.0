import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { ErrorState, LoadingState } from '../../components/States';
import { Divider } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { PublicBranch, PublicService } from './discoveryApi';
import { servicePrice } from './BranchServiceParts';
import { formattedPrice, isUnavailable, PublicPhoto } from './parts';

function OfferingTile({
  service,
  wide,
  onPress,
}: {
  service: PublicService;
  wide: boolean;
  onPress: () => void;
}) {
  const { colors, motion, radius, space } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View service ${service.name}, ${formattedPrice(
        service.effectivePrice,
      )}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tile,
        {
          width: wide ? '100%' : '48%',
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
        aspectRatio={wide ? 2.15 : 1.45}
        subtle
      />
      <View
        style={{
          gap: space[4],
          paddingHorizontal: space[4],
          paddingBottom: space[4],
        }}
      >
        <AppText variant="subtitle" numberOfLines={2} ellipsizeMode="tail">
          {service.name}
        </AppText>
        <AppText variant="subtitle" color="primary" numberOfLines={1}>
          {servicePrice(service.effectivePrice)}
        </AppText>
      </View>
    </Pressable>
  );
}

export function MoreFromBranch({
  branch,
  services,
  pending,
  error,
  retry,
  openService,
  viewAll,
}: {
  branch: PublicBranch;
  services: PublicService[];
  pending: boolean;
  error: unknown;
  retry: () => void;
  openService: (service: PublicService) => void;
  viewAll: () => void;
}) {
  const { sizes, space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const online = useSession(state => state.online);
  if (isUnavailable(error) || (!pending && !error && !services.length))
    return null;
  const wide = services.length === 1 || width / fontScale < 340;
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
            accessibilityLabel="All services"
            onPress={viewAll}
            style={[
              styles.viewAll,
              { minHeight: sizes.touch, paddingHorizontal: space[8] },
            ]}
          >
            <AppText variant="label" color="primary">
              All services
            </AppText>
          </Pressable>
        ) : null}
      </View>
      {services.length ? (
        <View style={[styles.grid, { rowGap: space[12] }]}>
          {services.map(item => (
            <OfferingTile
              key={item.branchServiceId}
              service={item}
              wide={wide}
              onPress={() => openService(item)}
            />
          ))}
        </View>
      ) : pending && online ? (
        <LoadingState label="Loading more services" />
      ) : error ? (
        <ErrorState
          title="Could not load more services"
          message="Check your connection and try again."
          onRetry={retry}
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
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  heading: { flexDirection: 'row', alignItems: 'center' },
  headingText: { flex: 1, minWidth: 0 },
  tile: { borderWidth: 1, overflow: 'hidden' },
  viewAll: { justifyContent: 'center' },
});
