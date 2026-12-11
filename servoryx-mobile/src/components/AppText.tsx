import React, { forwardRef } from 'react';
import { Text, StyleSheet, type TextProps } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';
import type { Colors, typography } from '../theme/tokens';

export const AppText = forwardRef<
  React.ComponentRef<typeof Text>,
  TextProps & { variant?: keyof typeof typography; color?: keyof Colors }
>(function ThemedText(
  { variant = 'body', color = 'ink', style, ...props },
  ref,
) {
  const theme = useAppTheme();
  return (
    <Text
      {...props}
      ref={ref}
      allowFontScaling
      style={[
        theme.typography[variant],
        styles.text,
        { color: theme.colors[color] },
        style,
      ]}
    />
  );
});

const styles = StyleSheet.create({
  text: { flexShrink: 1, textAlign: 'auto' },
});
