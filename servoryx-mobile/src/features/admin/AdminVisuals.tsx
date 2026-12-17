import React from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { AppText } from '../../components/AppText';
import { FeatureBackground } from '../../components/FeatureBackground';
import { ChevronRightIcon, type LucideIcon } from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';

export function AdminHeading({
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

export function AdminPanel({
  tone = 'surface',
  children,
}: React.PropsWithChildren<{
  tone?: 'surface' | 'feature' | 'notice' | 'warning';
}>) {
  const { colors, radius, space } = useAppTheme();
  const backgroundColor = {
    surface: colors.surface,
    feature: colors.feature,
    notice: colors.primarySoft,
    warning: colors.warningSoft,
  }[tone];
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor,
          borderColor: tone === 'surface' ? colors.border : backgroundColor,
          borderRadius:
            tone === 'feature' || tone === 'warning'
              ? radius.feature
              : radius.card,
          padding: space[12],
          gap: space[8],
        },
      ]}
    >
      {tone === 'feature' ? <FeatureBackground /> : null}
      {children}
    </View>
  );
}

export function AdminMark({
  icon: Icon,
  feature = false,
}: {
  icon: LucideIcon;
  feature?: boolean;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  return (
    <View
      style={[
        styles.center,
        {
          width: space[40],
          height: space[40],
          borderRadius: radius.control,
          backgroundColor: feature
            ? colors.onFeature + '22'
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

export function AdminIdentity({
  icon,
  title,
  description,
  children,
}: React.PropsWithChildren<{
  icon: LucideIcon;
  title: string;
  description?: string;
}>) {
  const { space } = useAppTheme();
  return (
    <AdminPanel tone="feature">
      {children}
      <View style={[styles.row, { gap: space[12] }]}>
        <AdminMark icon={icon} feature />
        <View style={styles.flex}>
          <AppText variant="subtitle" color="onFeature">
            {title}
          </AppText>
          {description ? (
            <AppText variant="meta" color="featureMuted">
              {description}
            </AppText>
          ) : null}
        </View>
      </View>
    </AdminPanel>
  );
}

export function AdminTile({
  icon,
  title,
  description,
  label,
  hint,
  onPress,
  children,
}: React.PropsWithChildren<{
  icon: LucideIcon;
  title: string;
  description?: string;
  label?: string;
  hint?: string;
  onPress?: () => void;
}>) {
  const { colors, sizes, radius, space, motion } = useAppTheme();
  const content = (
    <View style={[styles.row, { gap: space[12], padding: space[12] }]}>
      <AdminMark icon={icon} />
      <View style={[styles.flex, { gap: space[4] }]}>
        <AppText variant="label">{title}</AppText>
        {description ? (
          <AppText variant="meta" color="muted">
            {description}
          </AppText>
        ) : null}
        {children}
      </View>
      {onPress ? (
        <ChevronRightIcon
          accessible={false}
          size={sizes.smallIcon}
          color={colors.primary}
        />
      ) : null}
    </View>
  );
  const outline = [
    styles.panel,
    {
      backgroundColor: colors.surface,
      borderColor: colors.border,
      borderRadius: radius.card,
    },
  ];
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      accessibilityHint={hint ?? description}
      onPress={onPress}
      style={({ pressed }) => [
        ...outline,
        { opacity: pressed ? motion.pressedOpacity : 1 },
      ]}
    >
      {content}
    </Pressable>
  ) : (
    <View style={outline}>{content}</View>
  );
}

export function AdminGraphic({
  icon: Icon,
  tone,
}: {
  icon: LucideIcon;
  tone: 'feature' | 'notice' | 'warning';
}) {
  const { colors, radius, space } = useAppTheme();
  const ink =
    tone === 'feature'
      ? colors.featureProgress
      : tone === 'warning'
      ? colors.warningInk
      : colors.primary;
  return (
    <AdminPanel tone={tone}>
      <View
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.center,
          tone === 'feature' ? styles.featureGraphic : styles.graphic,
        ]}
      >
        {[104, 140, 176].map((size, index) => (
          <View
            key={size}
            style={[
              styles.ring,
              {
                width: size,
                height: size,
                borderRadius: radius.pill,
                borderColor: ink,
                opacity: 0.3 - index * 0.09,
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
              backgroundColor:
                tone === 'feature' ? colors.onFeature + '1B' : colors.surface,
            },
          ]}
        >
          <Icon accessible={false} color={ink} size={space[32]} />
        </View>
      </View>
    </AdminPanel>
  );
}

export function AdminChoices<T extends string>({
  options,
  value,
  onChange,
}: {
  options: ReadonlyArray<{ value: T; label: string; icon?: LucideIcon }>;
  value: T;
  onChange: (value: T) => void;
}) {
  const { colors, motion, sizes, space, radius } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const twoColumns = width >= 350 && fontScale < 1.45;
  const rows = twoColumns
    ? Array.from({ length: Math.ceil(options.length / 2) }, (_, i) =>
        options.slice(i * 2, i * 2 + 2),
      )
    : options.map(option => [option]);
  return (
    <View accessibilityRole="radiogroup" style={{ gap: space[8] }}>
      {rows.map(row => (
        <View
          key={row[0].value}
          style={[styles.row, styles.stretch, { gap: space[8] }]}
        >
          {row.map(({ value: key, label, icon: Icon }) => {
            const selected = key === value;
            return (
              <Pressable
                key={key}
                accessibilityLabel={label}
                accessibilityRole="radio"
                accessibilityState={{ checked: selected }}
                onPress={() => onChange(key)}
                style={({ pressed }) => [
                  styles.flex,
                  styles.row,
                  styles.choice,
                  !Icon && styles.center,
                  {
                    minHeight: sizes.touch,
                    padding: space[8],
                    gap: space[8],
                    borderRadius: radius.control,
                    borderColor: selected ? colors.primary : colors.border,
                    backgroundColor: selected
                      ? colors.primarySoft
                      : colors.surface,
                    opacity: pressed ? motion.pressedOpacity : 1,
                  },
                ]}
              >
                {Icon ? (
                  <Icon
                    accessible={false}
                    size={sizes.smallIcon}
                    color={colors.primary}
                  />
                ) : null}
                <AppText variant="label" color={selected ? 'primary' : 'ink'}>
                  {label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  stretch: { alignItems: 'stretch' },
  center: { alignItems: 'center', justifyContent: 'center' },
  panel: { borderWidth: 1, overflow: 'hidden' },
  choice: { borderWidth: 1 },
  graphic: { minHeight: 164 },
  featureGraphic: { minHeight: 218 },
  ring: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth },
});
