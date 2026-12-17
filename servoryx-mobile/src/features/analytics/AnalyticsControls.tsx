import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import CircleIcon from 'lucide-react-native/icons/circle';
import CircleCheckIcon from 'lucide-react-native/icons/circle-check';
import { AppText } from '../../components/AppText';
import {
  BriefcaseBusinessIcon,
  Building2Icon,
  ChevronDownIcon,
  ChevronRightIcon,
  InfoIcon,
  MapPinIcon,
  type LucideIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { AnalyticsLevel } from './api';

export const levelLabel = {
  COMPANY: 'Company',
  BUSINESS: 'Business',
  BRANCH: 'Branch',
} as const;

export const scopeIcon = {
  COMPANY: Building2Icon,
  BUSINESS: BriefcaseBusinessIcon,
  BRANCH: MapPinIcon,
} satisfies Record<AnalyticsLevel, LucideIcon>;

export function ScopeBanner({
  icon: Icon,
  title,
  subtitle,
  onPress,
  expanded,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  onPress?: () => void;
  expanded?: boolean;
}) {
  const { colors, motion, radius, sizes, space } = useAppTheme();
  const style = [
    styles.row,
    styles.clipped,
    {
      borderRadius: radius.card,
      backgroundColor: colors.feature,
      padding: space[12],
      gap: space[12],
    },
  ];
  const content = (
    <>
      <View
        style={StyleSheet.absoluteFill}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
      >
        <Svg width="100%" height="100%">
          <Defs>
            <LinearGradient
              id="analyticsBanner"
              x1="0%"
              y1="100%"
              x2="100%"
              y2="0%"
            >
              <Stop offset="0%" stopColor={colors.feature} />
              <Stop offset="100%" stopColor={colors.accountHeroEnd} />
            </LinearGradient>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#analyticsBanner)" />
        </Svg>
      </View>
      <View
        style={[
          styles.icon,
          {
            width: sizes.brandMark,
            height: sizes.brandMark,
            borderRadius: radius.control,
            backgroundColor: colors.accountAvatar,
          },
        ]}
      >
        <Icon
          color={colors.featureProgress}
          size={sizes.icon}
          accessible={false}
        />
      </View>
      <View style={styles.flex}>
        <AppText variant="subtitle" color="onFeature">
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="meta" color="featureMuted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {onPress ? (
        <ChevronDownIcon
          color={colors.featureProgress}
          size={sizes.smallIcon}
          accessible={false}
        />
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={['Choose scope', title, subtitle]
        .filter(Boolean)
        .join('. ')}
      accessibilityState={{ expanded }}
      onPress={onPress}
      style={({ pressed }) => [
        ...style,
        pressed && { opacity: motion.pressedOpacity },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={style}>{content}</View>
  );
}

export function AnalyticsOption({
  icon: Icon,
  title,
  subtitle,
  label,
  kind,
  checked = false,
  expanded,
  onPress,
}: {
  icon: LucideIcon;
  title: string;
  subtitle?: string;
  label?: string;
  kind: 'period' | 'choice' | 'scope' | 'details';
  checked?: boolean;
  expanded?: boolean;
  onPress: () => void;
}) {
  const { colors, motion, radius, sizes, space } = useAppTheme();
  const radio = kind === 'choice' || kind === 'scope';
  const EndIcon = checked
    ? CircleCheckIcon
    : kind === 'choice'
    ? CircleIcon
    : kind === 'period'
    ? ChevronDownIcon
    : ChevronRightIcon;
  return (
    <Pressable
      accessibilityRole={radio ? 'radio' : 'button'}
      accessibilityLabel={label ?? [title, subtitle].filter(Boolean).join(', ')}
      accessibilityState={radio ? { checked } : { expanded }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: sizes.touch,
          borderRadius: kind === 'period' ? radius.control : radius.card,
          borderColor: checked
            ? colors.primary
            : kind === 'period'
            ? colors.controlBorder
            : colors.border,
          backgroundColor: checked
            ? colors.primarySoft
            : kind === 'details'
            ? colors.canvas
            : colors.surface,
          paddingHorizontal: space[12],
          paddingVertical:
            kind === 'period'
              ? space[4]
              : kind === 'choice'
              ? space[16]
              : space[12],
          gap: space[12],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
        styles.outline,
      ]}
    >
      <View
        style={
          radio
            ? [
                styles.icon,
                {
                  width: sizes.brandMark,
                  height: sizes.brandMark,
                  borderRadius: radius.control,
                  backgroundColor: checked
                    ? colors.surface
                    : colors.primarySoft,
                },
              ]
            : undefined
        }
      >
        <Icon
          color={colors.primary}
          size={radio ? sizes.icon : sizes.smallIcon}
          accessible={false}
        />
      </View>
      <View style={styles.flex}>
        <AppText
          variant="subtitle"
          color={kind === 'details' ? 'primary' : 'ink'}
        >
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="meta" color="muted">
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <EndIcon
        color={
          kind === 'period' || (kind === 'choice' && !checked)
            ? colors.controlBorder
            : colors.primary
        }
        size={sizes.smallIcon}
        accessible={false}
      />
    </Pressable>
  );
}

export function AnalyticsNote({
  children,
  tinted = false,
}: React.PropsWithChildren<{ tinted?: boolean }>) {
  const { colors, radius, sizes, space } = useAppTheme();
  return (
    <View
      style={[
        styles.note,
        {
          gap: space[8],
          padding: tinted ? space[12] : space[0],
          borderRadius: radius.control,
          backgroundColor: tinted ? colors.primarySoft : colors.transparent,
        },
      ]}
    >
      <InfoIcon
        size={sizes.smallIcon}
        color={colors.primary}
        accessible={false}
      />
      <AppText
        variant="meta"
        color={tinted ? 'ink' : 'muted'}
        style={styles.flex}
      >
        {children}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  clipped: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  note: { flexDirection: 'row', alignItems: 'flex-start' },
  outline: { borderWidth: 1 },
});
