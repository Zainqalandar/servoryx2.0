import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { LucideIcon } from './icons';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { typography } from '../theme/tokens';

export type ButtonProps = Omit<PressableProps, 'children' | 'style'> & {
  label: string;
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive' | 'dangerGhost';
  loading?: boolean;
  icon?: LucideIcon;
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon: Icon,
  compact = false,
  style,
  ...props
}: ButtonProps) {
  const { colors, sizes, space, radius, motion } = useAppTheme();
  const blocked = disabled || loading;
  const foreground = disabled
    ? colors.disabledInk
    : variant === 'primary'
    ? colors.onPrimary
    : variant === 'destructive'
    ? colors.onDanger
    : variant === 'dangerGhost'
    ? colors.danger
    : colors.primary;
  const background = disabled
    ? colors.disabledSurface
    : variant === 'primary'
    ? colors.primary
    : variant === 'destructive'
    ? colors.danger
    : variant === 'secondary'
    ? colors.surface
    : colors.transparent;
  return (
    <Pressable
      {...props}
      accessibilityRole="button"
      accessibilityLabel={props.accessibilityLabel ?? label}
      accessibilityState={{
        ...props.accessibilityState,
        disabled: blocked,
        busy: loading,
      }}
      disabled={blocked}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: compact ? sizes.touch : sizes.control,
          padding: compact ? space[8] : space[12],
          paddingHorizontal: compact ? space[8] : space[16],
          gap: compact ? space[4] : space[8],
          borderRadius: radius.control,
          borderWidth: variant === 'secondary' && !disabled ? 1 : 0,
          borderColor: colors.border,
          backgroundColor: background,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} accessible={false} />
      ) : Icon ? (
        <Icon
          size={compact ? space[16] : sizes.smallIcon}
          color={foreground}
          accessible={false}
        />
      ) : null}
      <AppText
        variant={compact ? 'meta' : 'body'}
        style={[styles.label, { color: foreground }]}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

export function IconButton({
  label,
  icon: Icon,
  onPress,
  disabled = false,
  primary = false,
  loading = false,
  busy = loading,
}: {
  label: string;
  icon: LucideIcon;
  onPress: PressableProps['onPress'];
  disabled?: boolean;
  primary?: boolean;
  loading?: boolean;
  busy?: boolean;
}) {
  const { colors, sizes, radius, motion } = useAppTheme();
  const foreground = disabled
    ? colors.disabledInk
    : primary
    ? colors.onPrimary
    : colors.primary;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: disabled || loading, busy }}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        {
          minHeight: sizes.touch,
          minWidth: sizes.touch,
          borderRadius: primary ? sizes.touch / 2 : radius.control,
          backgroundColor:
            disabled && primary
              ? colors.disabledSurface
              : primary
              ? colors.primary
              : colors.primarySoft,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      {loading ? (
        <ActivityIndicator color={foreground} accessible={false} />
      ) : (
        <Icon size={sizes.icon} color={foreground} accessible={false} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: typography.subtitle.fontWeight, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
});
