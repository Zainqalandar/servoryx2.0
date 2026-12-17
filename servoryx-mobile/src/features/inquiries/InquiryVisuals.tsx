import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { FeatureBackground } from '../../components/FeatureBackground';
import {
  ChevronRightIcon,
  ShieldAlertIcon,
  type LucideIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';

export function InquiryHeading({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[4] }}>
      <AppText variant="display" accessibilityRole="header">
        {title}
      </AppText>
      {description ? (
        <AppText variant="meta" color="muted">
          {description}
        </AppText>
      ) : null}
    </View>
  );
}

function InquiryMark({
  icon: Icon,
  feature = false,
}: {
  icon: LucideIcon;
  feature?: boolean;
}) {
  const { colors, radius, sizes } = useAppTheme();
  return (
    <View
      style={[
        styles.center,
        {
          width: sizes.touch,
          height: sizes.touch,
          borderRadius: radius.control,
          backgroundColor: feature
            ? colors.onFeature + '19'
            : colors.primarySoft,
        },
      ]}
    >
      <Icon
        accessible={false}
        size={sizes.smallIcon}
        color={feature ? colors.featureProgress : colors.primary}
      />
    </View>
  );
}

export function InquiryFeature({ children }: React.PropsWithChildren) {
  const { colors, radius, space } = useAppTheme();
  return (
    <View
      style={[
        styles.clip,
        {
          backgroundColor: colors.feature,
          borderRadius: radius.feature,
          padding: space[16],
          gap: space[12],
        },
      ]}
    >
      <FeatureBackground />
      {children}
    </View>
  );
}

export function InquiryIdentity({
  title,
  detail,
  icon,
  children,
}: React.PropsWithChildren<{
  title: string;
  detail: string;
  icon: LucideIcon;
}>) {
  const { space } = useAppTheme();
  return (
    <InquiryFeature>
      <View style={[styles.row, { gap: space[12] }]}>
        <InquiryMark icon={icon} feature />
        <View style={styles.fill}>
          <AppText variant="subtitle" color="onFeature">
            {title}
          </AppText>
          <AppText variant="meta" color="featureMuted">
            {detail}
          </AppText>
        </View>
      </View>
      {children}
    </InquiryFeature>
  );
}

export function InquiryRow({
  label,
  hint,
  title,
  icon,
  trailing: Trailing = ChevronRightIcon,
  onPress,
  children,
}: React.PropsWithChildren<{
  label: string;
  hint?: string;
  title: string;
  icon: LucideIcon;
  trailing?: LucideIcon;
  onPress: () => void;
}>) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        styles.outline,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: radius.card,
          padding: space[12],
          gap: space[12],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <InquiryMark icon={icon} />
      <View style={styles.fill}>
        <AppText variant="subtitle">{title}</AppText>
        {children}
      </View>
      <Trailing
        accessible={false}
        size={sizes.smallIcon}
        color={colors.primary}
      />
    </Pressable>
  );
}

export function InquiryIllustration({
  icon: Icon,
  dark = false,
}: {
  icon: LucideIcon;
  dark?: boolean;
}) {
  const { colors, radius, space } = useAppTheme();
  const ring = dark ? colors.featureProgress : colors.accent;
  return (
    <View
      style={[styles.center, styles.illustration]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {[112, 148, 184].map((diameter, index) => (
        <View
          key={diameter}
          style={[
            styles.ring,
            {
              width: diameter,
              height: diameter,
              borderColor: ring,
              borderRadius: radius.pill,
              opacity: 0.38 - index * 0.09,
            },
          ]}
        />
      ))}
      <View
        style={[
          styles.center,
          {
            width: space[40] * 2,
            height: space[40] * 2,
            borderRadius: radius.feature,
            backgroundColor: dark ? colors.onFeature + '16' : colors.surface,
          },
        ]}
      >
        <Icon
          accessible={false}
          size={space[32]}
          color={dark ? colors.featureProgress : colors.warningInk}
        />
      </View>
    </View>
  );
}

export function InquiryAccessChanged({
  refresh,
  refreshing,
  online,
}: {
  refresh: () => void;
  refreshing?: boolean;
  online: boolean;
}) {
  const { colors, radius, space } = useAppTheme();
  return (
    <View
      style={[
        styles.clip,
        {
          backgroundColor: colors.warningSoft,
          borderRadius: radius.feature,
          padding: space[16],
          gap: space[12],
        },
      ]}
    >
      <InquiryIllustration icon={ShieldAlertIcon} />
      <AppText
        variant="title"
        accessibilityRole="alert"
        style={styles.centerText}
      >
        Access changed
      </AppText>
      <AppText variant="meta" style={styles.centerText}>
        Refresh to see inquiries for your current company and branch
        assignments.
      </AppText>
      <Button
        label="Refresh access"
        disabled={!online}
        loading={refreshing}
        onPress={refresh}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1, minWidth: 0 },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  clip: { overflow: 'hidden' },
  outline: { borderWidth: 1 },
  illustration: { minHeight: 190 },
  ring: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth },
});
