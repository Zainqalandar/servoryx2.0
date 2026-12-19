import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText } from '../../components/AppText';
import {
  BadgeCheckIcon,
  ChevronRightIcon,
  DropletIcon,
  ZapIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { CityBranch, CityService } from './discoveryApi';
import {
  BranchRating,
  formattedPrice,
  PublicPhoto,
  ratingLabel,
  typeLabels,
} from './parts';

// Keep the stored name for navigation and assistive text. In the selected city
// avoid repeating the same city prefix on every card.
function branchLabel(name: string, city: string, selectedCity?: string) {
  const prefix = city.toLowerCase() + ' ';
  if (
    city.toLowerCase() === selectedCity?.toLowerCase() &&
    name.toLowerCase().startsWith(prefix)
  ) {
    return name.slice(prefix.length).trim() || name;
  }
  if (name.toLowerCase().includes(city.toLowerCase()) || city === selectedCity)
    return name;
  return `${name} · ${city}`;
}

function CompanyMark({ listing }: { listing: CityBranch | CityService }) {
  const { sizes } = useAppTheme();
  return (
    <PublicPhoto
      thumbnail
      thumbnailSize={sizes.brandMark}
      media={listing.company.logo}
      title={listing.company.name}
      placeholder={listing.business.type === 'PLUMBING' ? DropletIcon : ZapIcon}
      fit="contain"
    />
  );
}

function VerifiedName({ name, small }: { name: string; small?: boolean }) {
  const { colors, space } = useAppTheme();
  return (
    <View style={[styles.row, { gap: space[4] }]}>
      <AppText
        variant="meta"
        style={!small && styles.strong}
        color={small ? 'muted' : 'ink'}
        numberOfLines={1}
        ellipsizeMode="tail"
      >
        {name}
      </AppText>
      <BadgeCheckIcon
        color={colors.onPrimary}
        fill={colors.primary}
        size={space[16]}
        accessible={false}
      />
    </View>
  );
}

export function CityBranchCard({
  branch,
  onPress,
  width,
  selectedCity,
}: {
  branch: CityBranch;
  onPress: () => void;
  width?: number;
  selectedCity?: string;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  const plumbing = branch.business.type === 'PLUMBING';
  const category = typeLabels[branch.business.type];
  const inRail = width !== undefined;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View company ${branch.company.name}, ${branch.name}`}
      accessibilityHint={`Verified company. ${branch.city}, ${
        branch.address
      }, ${category}. ${ratingLabel(branch.rating)}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        {
          width,
          gap: space[8],
          padding: space[12],
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: plumbing
            ? colors.plumbingSoft
            : colors.electricalSoft,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <View style={[styles.row, styles.wrap, { gap: space[8] }]}>
        <CompanyMark listing={branch} />
        <View
          style={[
            styles.rating,
            { paddingLeft: space[8], borderColor: colors.border },
          ]}
        >
          <BranchRating rating={branch.rating} />
        </View>
      </View>
      <View style={[inRail && styles.fillHeight, { gap: space[4] }]}>
        <View
          style={[
            styles.row,
            styles.spread,
            inRail && styles.fillHeight,
            { gap: space[4] },
          ]}
        >
          <AppText
            variant="body"
            style={styles.strong}
            numberOfLines={inRail ? 2 : undefined}
            ellipsizeMode="tail"
          >
            {inRail
              ? branchLabel(branch.name, branch.city, selectedCity)
              : branch.name}
          </AppText>
          <ChevronRightIcon
            color={colors.ink}
            size={sizes.smallIcon}
            accessible={false}
          />
        </View>
        <VerifiedName name={branch.company.name} small />
        {!inRail && (
          <AppText variant="meta" color="muted">
            {category} ·{' '}
            {branch.address === branch.city
              ? branch.city
              : `${branch.city} · ${branch.address}`}
          </AppText>
        )}
      </View>
    </Pressable>
  );
}

export function CityServiceCard({
  service,
  selectedCity,
  openCompany,
  openService,
}: {
  service: CityService;
  selectedCity?: string;
  openCompany: () => void;
  openService: () => void;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stacked = width / fontScale < 355;
  const plumbing = service.business.type === 'PLUMBING';
  const TypeIcon = plumbing ? DropletIcon : ZapIcon;
  const price = formattedPrice(service.effectivePrice).replace(/\.00$/, '');
  const branch = branchLabel(service.branchName, service.city, selectedCity);
  const rating = service.branchRating;
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          borderColor: colors.border,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${service.name}, ${price}, ${
          typeLabels[service.business.type]
        }`}
        accessibilityHint={service.description}
        onPress={openService}
        style={({ pressed }) => ({
          opacity: pressed ? motion.pressedOpacity : 1,
        })}
      >
        <View>
          {service.image && (
            <PublicPhoto
              media={service.image}
              title={service.name}
              aspectRatio={2.85}
              edgeToEdge
              subtle
              placeholder={TypeIcon}
            />
          )}
          <View
            style={[
              styles.row,
              styles.badge,
              service.image && styles.overlay,
              {
                margin: space[12],
                paddingHorizontal: space[8],
                paddingVertical: space[4],
                gap: space[4],
                borderRadius: radius.pill,
                backgroundColor: service.image
                  ? colors.surface
                  : plumbing
                  ? colors.plumbingSoft
                  : colors.electricalSoft,
              },
            ]}
          >
            <TypeIcon
              size={space[16]}
              color={plumbing ? colors.plumbing : colors.accent}
              fill={plumbing ? colors.transparent : colors.accent}
              accessible={false}
            />
            <AppText variant="label">
              {typeLabels[service.business.type]}
            </AppText>
          </View>
        </View>
        <View
          style={{
            marginHorizontal: space[12],
            paddingTop: service.image ? space[8] : space[0],
            gap: space[4],
          }}
        >
          <View
            style={[
              !stacked && price.length <= 14 && styles.row,
              styles.spread,
              { gap: space[8] },
            ]}
          >
            <AppText
              variant="subtitle"
              style={styles.strong}
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {service.name}
            </AppText>
            <AppText
              variant="subtitle"
              style={[styles.strong, styles.price]}
              color="primary"
            >
              {price}
            </AppText>
          </View>
          {!!service.description && (
            <AppText
              color="muted"
              variant="meta"
              numberOfLines={2}
              ellipsizeMode="tail"
            >
              {service.description}
            </AppText>
          )}
        </View>
      </Pressable>
      <View
        style={[
          styles.footer,
          !stacked && styles.row,
          {
            gap: space[8],
            margin: space[12],
            paddingTop: space[12],
            borderColor: colors.border,
          },
        ]}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Open company profile: ${service.company.name}, ${service.branchName}`}
          accessibilityHint={`Verified company. ${branch}. ${
            rating ? ratingLabel(rating) : ''
          }`}
          onPress={openCompany}
          style={({ pressed }) => [
            styles.row,
            !stacked && styles.grow,
            {
              gap: space[8],
              minHeight: sizes.touch,
              opacity: pressed ? motion.pressedOpacity : 1,
            },
          ]}
        >
          <CompanyMark listing={service} />
          <View style={[styles.grow, { gap: space[4] }]}>
            <VerifiedName name={service.company.name} />
            <View style={[styles.row, { gap: space[4] }]}>
              <AppText
                color="muted"
                variant="meta"
                numberOfLines={1}
                ellipsizeMode="tail"
              >
                {branch}
              </AppText>
              {rating && rating.count > 0 && <BranchRating rating={rating} />}
            </View>
          </View>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`View service: ${service.name}, ${service.branchName}`}
          accessibilityHint={price}
          onPress={openService}
          style={({ pressed }) => [
            styles.row,
            styles.action,
            {
              minHeight: sizes.touch,
              gap: space[4],
              borderRadius: radius.control,
              paddingHorizontal: space[8],
              backgroundColor: colors.primarySoft,
              opacity: pressed ? motion.pressedOpacity : 1,
            },
          ]}
        >
          <AppText variant="label" color="primary">
            View service
          </AppText>
          <ChevronRightIcon
            color={colors.primary}
            size={space[16]}
            accessible={false}
          />
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, overflow: 'hidden' },
  rating: { borderLeftWidth: 1, flexShrink: 1 },
  fillHeight: { flexGrow: 1 },
  grow: { flex: 1 },
  price: { maxWidth: '100%', flexShrink: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  action: { justifyContent: 'center' },
  wrap: { flexWrap: 'wrap' },
  strong: { fontWeight: '700' },
  spread: { justifyContent: 'space-between' },
  badge: { alignSelf: 'flex-start' },
  overlay: { position: 'absolute', top: 0, left: 0 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth },
});
