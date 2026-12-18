import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  BadgeCheckIcon,
  DropletIcon,
  MapPinIcon,
  StarIcon,
  ZapIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { CityBranch, CityService } from './discoveryApi';
import { formattedPrice, PublicPhoto, ratingLabel, typeLabels } from './parts';

export function CityBranchCard({
  branch,
  onPress,
  width,
}: {
  branch: CityBranch;
  onPress: () => void;
  width?: number;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  const plumbing = branch.business.type === 'PLUMBING';
  const category = typeLabels[branch.business.type];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View company ${branch.company.name}, ${branch.name}`}
      accessibilityHint={`Verified company. ${branch.city}, ${branch.address}, ${category}. ${ratingLabel(
        branch.rating,
      )}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          gap: space[8],
          padding: space[12],
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      <View style={[styles.row, styles.top, { gap: space[8] }]}>
        <PublicPhoto
          media={branch.company.logo}
          title={branch.company.name}
          thumbnail
          thumbnailSize={sizes.brandMark}
          fit="contain"
          placeholder={plumbing ? DropletIcon : ZapIcon}
        />
        <View style={styles.content}>
          <AppText variant="label" numberOfLines={width ? 2 : undefined}>
            {branch.name}
          </AppText>
          <View style={[styles.row, { gap: space[4] }]}>
            <AppText
              variant="meta"
              color="muted"
              numberOfLines={width ? 2 : undefined}
              style={styles.shrink}
            >
              {branch.company.name}
            </AppText>
            <BadgeCheckIcon
              color={colors.primary}
              size={space[16]}
              accessible={false}
            />
          </View>
        </View>
      </View>
      <View style={[styles.row, styles.wrap, { gap: space[4] }]}>
        <View
          style={{
            paddingHorizontal: space[8],
            paddingVertical: space[4],
            borderRadius: radius.pill,
            backgroundColor: plumbing
              ? colors.plumbingSoft
              : colors.electricalSoft,
          }}
        >
          <AppText variant="label" color={plumbing ? 'plumbing' : 'electrical'}>
            {category}
          </AppText>
        </View>
        {branch.rating.average !== null ? (
          <>
            <StarIcon
              color={colors.warningInk}
              size={space[16]}
              accessible={false}
            />
            <AppText variant="label">
              {branch.rating.average.toFixed(1)} ({branch.rating.count})
            </AppText>
          </>
        ) : (
          <AppText color="muted" variant="meta">
            No reviews yet
          </AppText>
        )}
      </View>
      <View style={[styles.row, { gap: space[4] }]}>
          <MapPinIcon
            color={colors.muted}
            size={space[16]}
            accessible={false}
          />
          <AppText
            color="muted"
            variant="meta"
            style={styles.content}
            numberOfLines={width ? 1 : undefined}
          >
            {width || branch.address === branch.city
              ? branch.city
              : `${branch.city} · ${branch.address}`}
          </AppText>
      </View>
    </Pressable>
  );
}

export function CityServiceCard({
  service,
  openCompany,
  openService,
}: {
  service: CityService;
  openCompany: () => void;
  openService: () => void;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: colors.surface,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Open company profile: ${service.company.name}, ${service.branchName}`}
        accessibilityHint="Verified company."
        onPress={openCompany}
        style={({ pressed }) => [
          styles.row,
          {
            padding: space[12],
            gap: space[8],
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <PublicPhoto
          media={service.company.logo}
          title={service.company.name}
          thumbnail
          thumbnailSize={sizes.brandMark}
          fit="contain"
          placeholder={
            service.business.type === 'PLUMBING' ? DropletIcon : ZapIcon
          }
        />
        <View style={styles.content}>
          <View style={[styles.row, { gap: space[4] }]}>
            <AppText variant="subtitle" style={styles.shrink}>
              {service.company.name}
            </AppText>
            <BadgeCheckIcon
              color={colors.primary}
              size={sizes.smallIcon}
              accessible={false}
            />
          </View>
          <AppText color="muted" variant="meta">
            {service.branchName} · {service.city}
          </AppText>
        </View>
      </Pressable>
      {service.image ? (
        <PublicPhoto
          media={service.image}
          title={service.name}
          aspectRatio={1.6}
          edgeToEdge
          subtle
        />
      ) : null}
      <View style={{ padding: space[12], gap: space[8] }}>
        <View
          style={[styles.row, styles.wrap, styles.spread, { gap: space[4] }]}
        >
          <AppText variant="subtitle" style={styles.shrink}>
            {service.name}
          </AppText>
          <AppText variant="subtitle" color="primary">
            {formattedPrice(service.effectivePrice)}
          </AppText>
        </View>
        {service.description ? (
          <AppText color="muted" variant="meta" numberOfLines={2}>
            {service.description}
          </AppText>
        ) : null}
        <Button
          label="View service"
          accessibilityLabel={`View service: ${service.name}, ${service.branchName}`}
          onPress={openService}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: 'hidden' },
  content: { flex: 1 },
  shrink: { flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  spread: { justifyContent: 'space-between' },
  top: { alignItems: 'flex-start' },
});
