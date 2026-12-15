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
  variant?: 'primary' | 'secondary' | 'ghost' | 'destructive';
  loading?: boolean;
  icon?: LucideIcon;
  style?: StyleProp<ViewStyle>;
};

export function Button({
  label,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon: Icon,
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
          minHeight: sizes.control,
          padding: space[12],
          paddingHorizontal: space[16],
          gap: space[8],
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
        <Icon size={sizes.smallIcon} color={foreground} accessible={false} />
      ) : null}
      <AppText variant="body" style={[styles.label, { color: foreground }]}>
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
}: {
  label: string;
  icon: LucideIcon;
  onPress: PressableProps['onPress'];
  disabled?: boolean;
  primary?: boolean;
}) {
  const { colors, sizes, radius, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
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
      <Icon
        size={sizes.icon}
        color={
          disabled
            ? colors.disabledInk
            : primary
            ? colors.onPrimary
            : colors.primary
        }
        accessible={false}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  label: { fontWeight: typography.subtitle.fontWeight, textAlign: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  iconButton: { alignItems: 'center', justifyContent: 'center' },
});
