import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import { Pressable, StyleSheet, View } from 'react-native';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import {
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  BellIcon,
  FileIcon,
  FlagIcon,
  LogOutIcon,
  MoonIcon,
  SunIcon,
  UserPenIcon,
} from '../../components/icons';
import { Screen } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { AppHeader, StatusBadge } from '../../components/Surfaces';
import { signOut, useSession } from '../../services/session';
import { preferences } from '../../services/storage';
import { useThemeMode } from '../../theme/ThemeProvider';
import { VerificationUploads } from '../media/VerificationUploads';
import { AccountSettingsPage } from './AccountSettingsPage';
import { authMessage } from './messages';
import { useCurrentAccount } from './ProfileScreen';

export function CompanyAccount() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { query, online } = useCurrentAccount();
  const { theme, setMode } = useThemeMode();
  const { colors, motion, radius, sizes, space } = theme;
  const dark = theme.mode === 'dark';
  const AppearanceIcon = dark ? SunIcon : MoonIcon;
  const [savingTheme, setSavingTheme] = useState(false);
  const [themeError, setThemeError] = useState(false);
  const owner = useSession(
    state => state.session.state === 'active' && state.session.role === 'OWNER',
  );
  const account = query.data;
  const initials = account?.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => Array.from(word)[0]?.toUpperCase())
    .join('');

  async function switchTheme() {
    setSavingTheme(true);
    const next = dark ? 'light' : 'dark';
    try {
      await preferences.saveTheme(next);
      setMode(next);
      setThemeError(false);
    } catch {
      setThemeError(true);
    } finally {
      setSavingTheme(false);
    }
  }

  return (
    <Screen bottomInset={false} style={{ gap: space[20] }}>
      <AppHeader
        title="Account"
        display
        action={
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dark ? 'Use light theme' : 'Use dark theme'}
            accessibilityState={{ busy: savingTheme, disabled: savingTheme }}
            disabled={savingTheme}
            onPress={switchTheme}
            style={({ pressed }) => [
              styles.circle,
              {
                minWidth: sizes.touch,
                minHeight: sizes.touch,
                borderColor: colors.controlBorder,
                borderWidth: 1,
                borderRadius: radius.pill,
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            <AppearanceIcon
              size={sizes.icon}
              color={colors.ink}
              accessible={false}
            />
          </Pressable>
        }
      />
      {themeError ? (
        <AppText color="danger" accessibilityRole="alert">
          Could not save your preference. Try the theme switch again.
        </AppText>
      ) : null}
      {!online ? <OfflineBanner /> : null}
      {query.isError ? (
        <ErrorState
          title="Could not load your profile"
          message={authMessage(query.error)}
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : null}
      {account ? (
        <CompanyHero>
          <View style={[styles.identity, { gap: space[16] }]}>
            <View
              style={[
                styles.circle,
                {
                  width: sizes.avatar,
                  height: sizes.avatar,
                  borderRadius: radius.pill,
                  backgroundColor: colors.accountAvatar,
                },
              ]}
            >
              <AppText
                variant="section"
                color="onFeature"
                maxFontSizeMultiplier={1.4}
              >
                {initials}
              </AppText>
            </View>
            <View style={[styles.details, { gap: space[4] }]}>
              <StatusBadge label={owner ? 'Owner' : 'Manager'} />
              <AppText variant="title" color="onFeature">
                {account.name}
              </AppText>
              <AppText
                variant="meta"
                color="featureMuted"
                textBreakStrategy="simple"
              >
                {account.email}
              </AppText>
            </View>
          </View>
        </CompanyHero>
      ) : query.isPending && online ? (
        <LoadingState label="Loading your profile" />
      ) : null}
      <CompanyGroup title="Settings">
        <CompanyRow
          title="Edit profile"
          icon={UserPenIcon}
          onPress={() => navigation.navigate('CompanyEditProfile')}
        />
        <CompanyRow
          title="Notifications"
          icon={BellIcon}
          onPress={() => navigation.navigate('Notifications')}
        />
        <CompanyRow
          title="Your reports"
          icon={FlagIcon}
          onPress={() => navigation.navigate('YourReports')}
        />
      </CompanyGroup>
      {owner ? (
        <CompanyGroup title="Company">
          <CompanyRow
            title="Verification documents"
            icon={FileIcon}
            onPress={() => navigation.navigate('CompanyVerificationDocuments')}
          />
        </CompanyGroup>
      ) : null}
      <CompanyRow
        title="Sign out"
        icon={LogOutIcon}
        tone="danger"
        onPress={() => {
          signOut();
        }}
      />
    </Screen>
  );
}

export function CompanyVerificationDocuments() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { session, online } = useSession();
  if (session.state !== 'active' || session.role !== 'OWNER') return null;
  return (
    <AccountSettingsPage
      title="Verification documents"
      online={online}
      back={navigation.goBack}
    >
      <VerificationUploads accountId={session.accountId} online={online} />
    </AccountSettingsPage>
  );
}

const styles = StyleSheet.create({
  circle: { alignItems: 'center', justifyContent: 'center' },
  identity: { flexDirection: 'row', alignItems: 'center' },
  details: { flex: 1 },
});
