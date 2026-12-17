import React from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { CompanyHero } from '../../components/CompanySurfaces';
import { type LucideIcon } from '../../components/icons';
import { BottomActionBar, KeyboardForm } from '../../components/Screen';
import { AppHeader } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { BackHeader } from '../discovery/parts';

export function OwnerTitle({
  title,
  parent,
  detail,
  back,
}: {
  title: string;
  parent: string;
  detail?: string;
  back: () => void;
}) {
  const { space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <BackHeader title={parent} onBack={back} inline />
      <AppHeader title={title} display />
      {detail ? (
        <AppText color="muted" variant="meta">
          {detail}
        </AppText>
      ) : null}
    </View>
  );
}

export function OwnerIdentity({
  title,
  detail,
  icon: Icon,
  children,
}: React.PropsWithChildren<{
  title: string;
  detail?: string;
  icon: LucideIcon;
}>) {
  const { colors, sizes, space, radius } = useAppTheme();
  return (
    <CompanyHero compact>
      <View style={[styles.row, { gap: space[12] }]}>
        <View
          style={[
            styles.mark,
            {
              width: space[40],
              height: space[40],
              borderRadius: radius.control,
              backgroundColor: colors.onFeature + '20',
            },
          ]}
        >
          <Icon
            accessible={false}
            color={colors.featureProgress}
            size={sizes.smallIcon}
          />
        </View>
        <View style={styles.flex}>
          <AppText variant="subtitle" color="onFeature">
            {title}
          </AppText>
          {detail ? (
            <AppText variant="meta" color="featureMuted">
              {detail}
            </AppText>
          ) : null}
        </View>
      </View>
      {children}
    </CompanyHero>
  );
}

export function OwnerNotice({
  title,
  message,
  icon: Icon,
  tone = 'notice',
}: {
  title: string;
  message: string;
  icon: LucideIcon;
  tone?: 'notice' | 'warning' | 'danger';
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  const ink =
    tone === 'danger'
      ? 'danger'
      : tone === 'warning'
      ? 'warningInk'
      : 'primary';
  const surface =
    tone === 'danger'
      ? colors.dangerSoft
      : tone === 'warning'
      ? colors.warningSoft
      : colors.primarySoft;
  return (
    <View
      style={[
        styles.notice,
        {
          gap: space[8],
          padding: space[12],
          backgroundColor: surface,
          borderRadius: radius.control,
        },
      ]}
    >
      <Icon accessible={false} color={colors[ink]} size={sizes.smallIcon} />
      <View style={styles.flex}>
        <AppText
          variant="label"
          color={ink}
          accessibilityRole={tone === 'danger' ? 'alert' : undefined}
        >
          {title}
        </AppText>
        <AppText variant="meta">{message}</AppText>
      </View>
    </View>
  );
}

export function OwnerPair({
  children,
}: {
  children: [React.ReactElement, React.ReactElement];
}) {
  const { width, fontScale } = useWindowDimensions();
  const { space } = useAppTheme();
  if (width < 350 || fontScale > 1.3)
    return <View style={{ gap: space[12] }}>{children}</View>;
  return (
    <View style={[styles.notice, { gap: space[8] }]}>
      <View style={styles.flex}>{children[0]}</View>
      <View style={styles.flex}>{children[1]}</View>
    </View>
  );
}

export function OwnerForm({
  actions,
  children,
}: React.PropsWithChildren<{ actions: React.ReactNode }>) {
  const { height, fontScale } = useWindowDimensions();
  const { space } = useAppTheme();
  const docked = !!actions && height >= 560 && fontScale <= 1.5;
  return (
    <KeyboardForm
      bottomInset={false}
      avoidAndroidKeyboard
      style={{ gap: space[16] }}
      footer={
        <>
          {docked ? (
            <BottomActionBar bottomInset={false}>{actions}</BottomActionBar>
          ) : null}
        </>
      }
    >
      {children}
      {!docked ? actions : null}
    </KeyboardForm>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  notice: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1, minWidth: 0 },
  mark: { justifyContent: 'center', alignItems: 'center' },
});
