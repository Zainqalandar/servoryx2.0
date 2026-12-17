import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useAppTheme } from '../theme/ThemeProvider';
import { typography } from '../theme/tokens';
import { AppText } from './AppText';
import { FeatureBackground } from './FeatureBackground';
import { ChevronRightIcon, type LucideIcon } from './icons';
import { Card, Divider, SectionHeader } from './Surfaces';

export function CompanyHero({
  children,
  compact = false,
}: React.PropsWithChildren<{ compact?: boolean }>) {
  const { space } = useAppTheme();
  return (
    <Card
      feature
      style={[styles.surface, compact && { padding: space[12], gap: space[8] }]}
    >
      <FeatureBackground />
      {children}
    </Card>
  );
}

export function CompanyFormSection({
  title,
  description,
  children,
}: React.PropsWithChildren<{ title: string; description?: string }>) {
  const { space } = useAppTheme();
  return (
    <Card style={{ padding: space[16] }}>
      <SectionHeader title={title} description={description} />
      {children}
    </Card>
  );
}

export function CompanyGroup({
  title,
  children,
}: React.PropsWithChildren<{ title?: string }>) {
  const { colors, radius, space } = useAppTheme();
  const rows = React.Children.toArray(children);
  if (!rows.length) return null;
  return (
    <View style={{ gap: space[8] }}>
      {title ? (
        <AppText variant="section" accessibilityRole="header">
          {title}
        </AppText>
      ) : null}
      <View
        style={[
          styles.surface,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderRadius: radius.card,
          },
        ]}
      >
        {rows.map((row, index) => (
          <React.Fragment key={React.isValidElement(row) ? row.key : index}>
            {index > 0 ? <Divider /> : null}
            {row}
          </React.Fragment>
        ))}
      </View>
    </View>
  );
}

export function CompanyRow({
  title,
  detail,
  icon: Icon,
  tone = 'primary',
  accessibilityLabel,
  accessibilityHint,
  children,
  leading,
  action,
  expanded,
  onPress,
}: React.PropsWithChildren<{
  title: string;
  detail?: string;
  icon: LucideIcon;
  tone?: 'primary' | 'plumbing' | 'electrical' | 'muted' | 'success' | 'danger';
  accessibilityLabel?: string;
  accessibilityHint?: string;
  leading?: React.ReactNode;
  action?: string;
  expanded?: boolean;
  onPress?: () => void;
}>) {
  const { colors, sizes, radius, space } = useAppTheme();
  const tint = tone === 'muted' ? colors.canvas : colors[`${tone}Soft`];
  const rowStyle = [
    styles.row,
    {
      minHeight: sizes.control,
      gap: space[12],
      paddingHorizontal: space[12],
      paddingVertical: space[8],
    },
    tone === 'danger' && {
      borderWidth: 1,
      borderColor: colors.danger,
      borderRadius: radius.control,
    },
  ];
  const content = (
    <>
      {leading ?? (
        <View
          style={[
            styles.icon,
            {
              width: space[40],
              height: space[40],
              backgroundColor: tint,
              borderRadius: radius.control,
            },
          ]}
        >
          <Icon
            size={sizes.smallIcon}
            color={colors[tone]}
            accessible={false}
          />
        </View>
      )}
      <View style={styles.text}>
        <AppText
          style={styles.title}
          color={tone === 'danger' ? 'danger' : 'ink'}
        >
          {title}
        </AppText>
        {detail ? (
          <AppText variant="meta" color="muted">
            {detail}
          </AppText>
        ) : null}
        {children}
      </View>
      {onPress && action ? (
        <AppText variant="label" color="primary">
          {action}
        </AppText>
      ) : onPress && tone !== 'danger' ? (
        <ChevronRightIcon
          size={sizes.smallIcon}
          color={colors.muted}
          accessible={false}
        />
      ) : null}
    </>
  );
  return onPress ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint ?? detail}
      accessibilityState={expanded === undefined ? undefined : { expanded }}
      style={({ pressed }) => [rowStyle, pressed && { backgroundColor: tint }]}
      onPress={onPress}
    >
      {content}
    </Pressable>
  ) : (
    <View style={rowStyle}>{content}</View>
  );
}

const styles = StyleSheet.create({
  surface: { overflow: 'hidden', borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  icon: { alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1 },
  title: { fontWeight: typography.label.fontWeight },
});
