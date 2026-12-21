import React from 'react';
import { StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import {
  BadgeCheckIcon,
  Building2Icon,
  MapPinIcon,
  StarIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Money, PublicBranch, Rating } from './discoveryApi';
import { formattedPrice, PublicPhoto, ratingLabel } from './parts';

export const servicePrice = (price: Money) =>
  formattedPrice(price).replace(/\.00$/, '');

export function CompanyIdentity({
  branch,
  showBranch = false,
  compact = false,
}: {
  branch: PublicBranch;
  showBranch?: boolean;
  compact?: boolean;
}) {
  const { colors, space, sizes } = useAppTheme();
  const { company } = branch;
  return (
    <View style={[styles.row, styles.fill, { gap: space[12] }]}>
      <PublicPhoto
        media={company.logo}
        title={company.name + ' logo'}
        thumbnail
        subtle={!!company.logo}
        thumbnailSize={showBranch ? sizes.avatar : sizes.brandMark}
        fit="contain"
        placeholder={Building2Icon}
      />
      <View style={[styles.fill, { gap: space[4] }]}>
        <View style={[styles.row, { gap: space[4] }]}>
          <AppText
            variant={showBranch ? 'body' : 'subtitle'}
            numberOfLines={compact ? 1 : 2}
            ellipsizeMode="tail"
            accessibilityRole={showBranch ? undefined : 'header'}
            style={styles.bold}
          >
            {company.name}
          </AppText>
          <BadgeCheckIcon
            size={sizes.smallIcon}
            color={colors.onPrimary}
            fill={colors.primary}
            accessibilityLabel="Verified company"
            accessible
          />
        </View>
        {showBranch ? (
          <View style={[styles.row, { gap: space[4] }]}>
            <MapPinIcon
              color={colors.muted}
              size={space[16]}
              accessible={false}
            />
            <AppText
              variant="meta"
              color="muted"
              numberOfLines={compact ? 1 : undefined}
              ellipsizeMode="tail"
            >
              {compact ? branch.name + ' · ' + branch.city : branch.name}
            </AppText>
          </View>
        ) : null}
      </View>
    </View>
  );
}

export function BranchReviewSummary({ rating }: { rating: Rating }) {
  const { colors, space } = useAppTheme();
  return (
    <View
      style={[styles.row, styles.shrink, { gap: space[4] }]}
      accessible
      accessibilityLabel={ratingLabel(rating)}
    >
      <StarIcon
        accessible={false}
        size={space[16]}
        color={colors.accent}
        fill={rating.average === null ? colors.transparent : colors.accent}
      />
      <AppText variant="meta" color="muted">
        {rating.average === null ? (
          'Unrated'
        ) : (
          <>
            <AppText variant="meta" style={styles.bold}>
              {rating.average.toFixed(1)}
            </AppText>
            {' (' +
              rating.count +
              (rating.count === 1 ? ' review)' : ' reviews)')}
          </>
        )}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: '700' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
});
