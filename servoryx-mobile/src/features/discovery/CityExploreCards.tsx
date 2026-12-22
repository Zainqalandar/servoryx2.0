import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  BadgeCheckIcon,
  ChevronRightIcon,
  DropletIcon,
  MapPinIcon,
  MessageCircleIcon,
  ZapIcon,
} from '../../components/icons';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { servicePrice } from './BranchServiceParts';
import type { CityBranch, CityService } from './discoveryApi';
import { BranchRating, PublicPhoto, ratingLabel, typeLabels } from './parts';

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
        variant={small ? 'meta' : 'body'}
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

function ServiceCover({
  service,
  stacked,
}: {
  service: CityService;
  stacked: boolean;
}) {
  const { colors, space, radius } = useAppTheme();
  const plumbing = service.business.type === 'PLUMBING';
  const TypeIcon = plumbing ? DropletIcon : ZapIcon;
  return (
    <View
      style={[
        styles.cover,
        // Allow the image to grow with larger text.
        service.image && !stacked && styles.landscape,
        {
          backgroundColor: colors.feature,
          borderRadius: space[8],
        },
      ]}
    >
      {service.image && (
        <PublicPhoto
          media={service.image}
          title={service.name}
          fill
          edgeToEdge
          placeholder={TypeIcon}
        />
      )}
      <View
        style={[
          styles.row,
          styles.badge,
          {
            margin: space[12],
            paddingHorizontal: space[8],
            paddingVertical: space[4],
            gap: space[4],
            borderRadius: radius.pill,
            backgroundColor: colors.surface,
          },
        ]}
      >
        <TypeIcon
          size={space[16]}
          color={plumbing ? colors.plumbing : colors.accent}
          fill={plumbing ? colors.transparent : colors.accent}
          accessible={false}
        />
        <AppText variant="label">{typeLabels[service.business.type]}</AppText>
      </View>
      <View
        style={{
          paddingHorizontal: space[16],
          paddingBottom: space[12],
          paddingTop: service.image ? space[40] : space[4],
        }}
      >
        {service.image && (
          <View pointerEvents="none" style={StyleSheet.absoluteFill}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="title" x1="0" y1="0" x2="0" y2="1">
                  <Stop
                    offset="0"
                    stopColor={colors.photoScrim}
                    stopOpacity={0}
                  />
                  <Stop
                    offset="0.42"
                    stopColor={colors.photoScrim}
                    stopOpacity={0.65}
                  />
                  <Stop
                    offset="1"
                    stopColor={colors.photoScrim}
                    stopOpacity={0.96}
                  />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" fill="url(#title)" />
            </Svg>
          </View>
        )}
        <AppText
          variant="section"
          color="onFeature"
          style={[
            styles.strong,
            styles.title,
            { textShadowColor: colors.photoScrim },
          ]}
          numberOfLines={2}
          ellipsizeMode="tail"
        >
          {service.name}
        </AppText>
      </View>
    </View>
  );
}

export function CityServiceCard({
  service,
  selectedCity,
  openCompany,
  openService,
  openChat,
}: {
  service: CityService;
  selectedCity?: string;
  openCompany: () => void;
  openService: () => void;
  openChat: () => void;
}) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const online = useSession(state => state.online);
  const price = servicePrice(service.effectivePrice);
  const compact = width / fontScale < 375 || price.length > 10;
  const stacked = width / fontScale < 310;
  const inlinePrice = !stacked && price.length <= 12;
  const actionGap = compact ? space[4] : space[8];
  const branch = branchLabel(service.branchName, service.city, selectedCity);
  const rating = service.branchRating;
  const priceLabel = (
    <AppText
      variant={compact ? 'body' : 'subtitle'}
      style={[styles.strong, styles.price]}
      color="primary"
    >
      {price}
    </AppText>
  );
  return (
    <View
      style={[
        styles.card,
        {
          borderRadius: radius.card,
          backgroundColor: colors.surface,
          borderColor: colors.border,
          boxShadow: [
            {
              offsetX: 0,
              offsetY: 2,
              blurRadius: space[8],
              color: colors.cardShadow,
            },
          ],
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
          {
            padding: space[12],
            gap: space[12],
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <CompanyMark listing={service} />
        <View style={styles.grow}>
          <VerifiedName name={service.company.name} />
          <View style={[styles.row, { gap: space[4] }]}>
            <MapPinIcon
              color={colors.muted}
              size={space[16]}
              accessible={false}
            />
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
        <ChevronRightIcon
          color={colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
      </Pressable>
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
        <ServiceCover service={service} stacked={stacked} />
        {!!service.description && (
          <AppText
            color="muted"
            variant="meta"
            numberOfLines={2}
            ellipsizeMode="tail"
            style={{ marginHorizontal: space[16], marginTop: space[8] }}
          >
            {service.description}
          </AppText>
        )}
      </Pressable>
      <View
        style={{
          gap: actionGap,
          paddingVertical: space[12],
          paddingHorizontal: compact ? space[8] : space[12],
        }}
      >
        {!inlinePrice && priceLabel}
        <View style={[!stacked && styles.row, { gap: actionGap }]}>
          {inlinePrice && priceLabel}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View service: ${service.name}, ${service.branchName}`}
            accessibilityHint={price}
            onPress={openService}
            style={({ pressed }) => [
              styles.row,
              styles.action,
              !stacked && styles.grow,
              {
                minHeight: sizes.touch,
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            <AppText variant="meta" style={styles.strong} color="primary">
              View service
            </AppText>
            <ChevronRightIcon
              color={colors.primary}
              size={compact ? space[16] : sizes.smallIcon}
              accessible={false}
            />
          </Pressable>
          {!stacked && (
            <View
              style={[
                styles.divider,
                { height: space[32], backgroundColor: colors.border },
              ]}
            />
          )}
          <Button
            label="Chat"
            accessibilityLabel={`Chat about ${service.name}, ${service.branchName}`}
            icon={MessageCircleIcon}
            compact={compact}
            disabled={!online}
            onPress={openChat}
            style={{ minHeight: sizes.touch, paddingVertical: space[8] }}
          />
        </View>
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
  divider: { width: 1 },
  wrap: { flexWrap: 'wrap' },
  strong: { fontWeight: '700' },
  spread: { justifyContent: 'space-between' },
  badge: { alignSelf: 'flex-start' },
  cover: { overflow: 'hidden', justifyContent: 'space-between' },
  landscape: { aspectRatio: 1.76 },
  title: { textShadowRadius: 4, textShadowOffset: { width: 0, height: 1 } },
});
