import React from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import {
  CircleAlertIcon,
  InboxIcon,
  LockKeyholeIcon,
  ShieldAlertIcon,
  WifiOffIcon,
  XIcon,
  type LucideIcon,
} from './icons';
import { copy } from '../content/copy';
import { useAppTheme } from '../theme/ThemeProvider';
import { AppText } from './AppText';
import { Button, IconButton } from './Button';
import { Card } from './Surfaces';

type StateProps = { title: string; message: string; centered?: boolean };
function StatePanel({
  title,
  message,
  centered,
  icon: Icon,
  alert = false,
  action,
}: StateProps & {
  icon: LucideIcon;
  alert?: boolean;
  action?: React.ReactNode;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  return (
    <Card style={centered ? styles.centerPanel : undefined}>
      <View
        accessible={false}
        style={[
          styles.icon,
          {
            padding: space[12],
            borderRadius: radius.control,
            backgroundColor: alert ? colors.dangerSoft : colors.primarySoft,
          },
        ]}
      >
        <Icon
          size={sizes.icon}
          color={alert ? colors.danger : colors.primary}
          accessible={false}
        />
      </View>
      <AppText
        variant="subtitle"
        accessibilityRole={alert ? 'alert' : 'header'}
        accessibilityLiveRegion={alert ? 'polite' : 'none'}
        style={centered ? styles.centerText : undefined}
      >
        {title}
      </AppText>
      <AppText color="muted" style={centered ? styles.centerText : undefined}>
        {message}
      </AppText>
      {action}
    </Card>
  );
}

export const EmptyState = (props: StateProps) => (
  <StatePanel {...props} icon={InboxIcon} />
);
export const UnavailableState = (props: StateProps) => (
  <StatePanel {...props} icon={LockKeyholeIcon} />
);
export function ErrorState({
  onRetry,
  ...props
}: StateProps & { onRetry: () => void }) {
  return (
    <StatePanel
      {...props}
      icon={CircleAlertIcon}
      alert
      action={
        <Button
          label={copy.common.retry}
          variant="secondary"
          onPress={onRetry}
        />
      }
    />
  );
}
export function PermissionChangedState({
  onRefresh,
  ...props
}: StateProps & { onRefresh: () => void }) {
  return (
    <StatePanel
      {...props}
      icon={ShieldAlertIcon}
      alert
      action={
        <Button
          label={copy.common.refreshAccess}
          variant="secondary"
          onPress={onRefresh}
        />
      }
    />
  );
}
export function LoadingState({
  label = copy.common.loading,
}: {
  label?: string;
}) {
  const { colors, space } = useAppTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={[styles.loading, { gap: space[12], padding: space[24] }]}
    >
      <ActivityIndicator color={colors.primary} accessible={false} />
      <AppText color="muted">{label}</AppText>
    </View>
  );
}
export function Skeleton({ label = copy.common.loading }: { label?: string }) {
  const { colors, space, radius } = useAppTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityState={{ busy: true }}
      style={{ gap: space[12] }}
    >
      {[100, 70, 85].map(width => (
        <View
          key={width}
          style={{
            width: `${width}%`,
            minHeight: space[20],
            borderRadius: radius.control,
            backgroundColor: colors.border,
          }}
        />
      ))}
    </View>
  );
}
export function OfflineBanner({
  message = copy.common.offlineBody,
}: {
  message?: string;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  return (
    <View
      accessible
      accessibilityRole="alert"
      accessibilityLabel={`${copy.common.offline}. ${message}`}
      accessibilityLiveRegion="polite"
      style={[
        styles.banner,
        {
          gap: space[12],
          backgroundColor: colors.warningSoft,
          padding: space[16],
          borderRadius: radius.control,
        },
      ]}
    >
      <WifiOffIcon
        size={sizes.icon}
        color={colors.warningInk}
        accessible={false}
      />
      <View style={[styles.flex, { gap: space[4] }]}>
        <AppText variant="subtitle" color="warningInk">
          {copy.common.offline}
        </AppText>
        <AppText variant="meta" color="warningInk">
          {message}
        </AppText>
      </View>
    </View>
  );
}
export function Toast({
  message,
  onDismiss,
}: {
  message: string;
  onDismiss: () => void;
}) {
  const { space } = useAppTheme();
  return (
    <Card>
      <View style={[styles.banner, { gap: space[12] }]}>
        <AppText
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={styles.flex}
        >
          {message}
        </AppText>
        <IconButton
          label={copy.common.dismiss}
          icon={XIcon}
          onPress={onDismiss}
        />
      </View>
    </Card>
  );
}
const styles = StyleSheet.create({
  centerPanel: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  icon: { alignItems: 'center', alignSelf: 'flex-start' },
  loading: { alignItems: 'center' },
  banner: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
