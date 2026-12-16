import React from 'react';
import {
  Pressable,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { CheckIcon, ShieldCheckIcon } from './icons';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';

export function Card({
  children,
  style,
  feature = false,
}: React.PropsWithChildren<{
  style?: StyleProp<ViewStyle>;
  feature?: boolean;
}>) {
  const { colors, radius, space } = useAppTheme();
  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: feature ? colors.feature : colors.surface,
          borderColor: feature ? colors.feature : colors.border,
          borderRadius: feature ? radius.feature : radius.card,
          padding: space[20],
          gap: space[12],
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

export function Divider() {
  const { colors } = useAppTheme();
  return (
    <View
      style={{
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: colors.border,
      }}
    />
  );
}

export function StatusBadge({
  label,
  tone = 'neutral',
  verified = false,
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger';
  verified?: boolean;
}) {
  const { colors, space, radius, sizes } = useAppTheme();
  const ink =
    tone === 'success'
      ? colors.success
      : tone === 'warning'
      ? colors.warningInk
      : tone === 'danger'
      ? colors.danger
      : colors.muted;
  const surface =
    tone === 'success'
      ? colors.successSoft
      : tone === 'warning'
      ? colors.warningSoft
      : tone === 'danger'
      ? colors.dangerSoft
      : colors.canvas;
  return (
    <View
      accessible
      accessibilityLabel={label}
      style={[
        styles.badge,
        {
          backgroundColor: surface,
          paddingHorizontal: space[12],
          paddingVertical: space[4],
          borderRadius: radius.pill,
          gap: space[4],
        },
      ]}
    >
      {verified ? (
        <ShieldCheckIcon
          size={sizes.smallIcon}
          color={ink}
          accessible={false}
        />
      ) : null}
      <AppText variant="label" style={{ color: ink }}>
        {label}
      </AppText>
    </View>
  );
}

export function FilterChip({
  label,
  selected,
  onPress,
  selection = 'checkbox',
  disabled = false,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
  selection?: 'checkbox' | 'radio';
  disabled?: boolean;
}) {
  const { colors, sizes, space, radius, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole={selection}
      accessibilityLabel={label}
      accessibilityState={{ checked: selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: sizes.touch,
          borderRadius: radius.pill,
          borderColor: selected ? colors.primary : colors.controlBorder,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          paddingHorizontal: space[16],
          paddingVertical: space[8],
          gap: space[8],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      {selected ? (
        <CheckIcon
          size={sizes.smallIcon}
          color={colors.primary}
          accessible={false}
        />
      ) : null}
      <AppText variant="meta" color={selected ? 'primary' : 'ink'}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function AppHeader({
  title,
  eyebrow,
  action,
  display = false,
}: {
  title: string;
  eyebrow?: string;
  action?: React.ReactNode;
  display?: boolean;
}) {
  const { space } = useAppTheme();
  return (
    <View style={[styles.header, { gap: space[12] }]}>
      <View style={styles.headerText}>
        {eyebrow ? (
          <AppText variant="label" color="primary">
            {eyebrow}
          </AppText>
        ) : null}
        <AppText
          variant={display ? 'display' : 'title'}
          accessibilityRole="header"
        >
          {title}
        </AppText>
      </View>
      {action}
    </View>
  );
}

export function SectionHeader({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[4] }}>
      <AppText variant="section" accessibilityRole="header">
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

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    flexShrink: 1,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
  },
  headerText: { flex: 1 },
});
