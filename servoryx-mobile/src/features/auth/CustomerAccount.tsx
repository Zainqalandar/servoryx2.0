import React, { useState } from 'react';
import {
  useIsFocused,
  useNavigation,
  type NavigationProp,
} from '@react-navigation/native';
import { skipToken, useQuery } from '@tanstack/react-query';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import {
  BellIcon,
  CameraIcon,
  ChevronRightIcon,
  FlagIcon,
  LockKeyholeIcon,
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
import type { Account } from '../../services/authContracts';
import { signOut } from '../../services/session';
import { preferences } from '../../services/storage';
import { useAppTheme, useThemeMode } from '../../theme/ThemeProvider';
import { fetchMediaTicket } from '../media/mediaApi';
import { authMessage } from './messages';
import { useCurrentAccount } from './ProfileScreen';

const settings = [
  { label: 'Edit profile', icon: UserPenIcon, route: 'CustomerEditProfile' },
  {
    label: 'Change password',
    icon: LockKeyholeIcon,
    route: 'CustomerChangePassword',
  },
  { label: 'Notifications', icon: BellIcon, route: 'Notifications' },
  { label: 'Your reports', icon: FlagIcon, route: 'YourReports' },
] as const;

function IdentityCard({
  account,
  online,
}: {
  account: Account;
  online: boolean;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const focused = useIsFocused();
  const { colors, radius, sizes, space, motion } = useAppTheme();
  const [failedUrl, setFailedUrl] = useState<string>();
  const photo = account.photo;
  const ticket = useQuery({
    queryKey: ['account-photo', account.id, photo?.assetId],
    enabled: !!photo && online && focused,
    staleTime: 45_000,
    queryFn: photo
      ? ({ signal }) => fetchMediaTicket(photo, signal)
      : skipToken,
  });
  const url = ticket.data?.url;
  const initials = account.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => Array.from(part)[0]?.toUpperCase())
    .join('');
  const avatar = sizes.avatar + space[24];
  return (
    <View
      style={[
        styles.hero,
        {
          backgroundColor: colors.feature,
          borderRadius: radius.feature,
          padding: space[20],
          gap: space[16],
        },
      ]}
    >
      <View
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 350 172"
          preserveAspectRatio="none"
        >
          <Defs>
            <LinearGradient
              id="account-background"
              x1="0"
              y1="0.75"
              x2="1"
              y2="0.3"
            >
              <Stop offset="0" stopColor={colors.accountHeroStart} />
              <Stop offset="1" stopColor={colors.accountHeroEnd} />
            </LinearGradient>
          </Defs>
          <Rect width="350" height="172" fill="url(#account-background)" />
          <Path
            d="M229 172C253 105 308 116 328 3M248 172C272 112 324 110 340 2M269 172C293 121 336 112 350 5"
            fill="none"
            stroke={colors.onFeature}
            strokeOpacity={0.16}
            strokeWidth={1}
          />
        </Svg>
      </View>
      <View style={[styles.photoRow, { gap: space[16] }]}>
        <View
          style={[
            styles.avatar,
            {
              width: avatar,
              height: avatar,
              borderRadius: avatar / 2,
              backgroundColor: colors.accountAvatar,
            },
          ]}
        >
          {url && failedUrl !== url ? (
            <Image
              accessibilityLabel="Profile photo"
              source={{ uri: url, cache: 'reload' }}
              onError={() => setFailedUrl(url)}
              style={StyleSheet.absoluteFill}
            />
          ) : (
            <AppText
              variant="section"
              color="onFeature"
              maxFontSizeMultiplier={1.4}
            >
              {initials}
            </AppText>
          )}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => navigation.navigate('CustomerChangePhoto')}
          style={({ pressed }) => [
            styles.actionRow,
            {
              minHeight: sizes.touch,
              paddingHorizontal: space[12],
              paddingVertical: space[8],
              gap: space[8],
              borderRadius: radius.control,
              borderWidth: 1,
              borderColor: colors.featureMuted,
              opacity: pressed ? motion.pressedOpacity : 1,
            },
          ]}
        >
          <CameraIcon
            size={sizes.smallIcon}
            color={colors.onFeature}
            accessible={false}
          />
          <AppText color="onFeature" variant="label">
            Change photo
          </AppText>
        </Pressable>
      </View>
      <View style={{ gap: space[4] }}>
        <AppText color="onFeature" variant="title">
          {account.name}
        </AppText>
        <AppText color="featureMuted" variant="meta" textBreakStrategy="simple">
          {account.email}
        </AppText>
      </View>
      {online && (ticket.isError || (!!url && failedUrl === url)) ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Retry loading profile photo"
          disabled={ticket.isFetching}
          onPress={() => {
            setFailedUrl(undefined);
            ticket.refetch();
          }}
          style={[styles.actionRow, { minHeight: sizes.touch }]}
        >
          <AppText color="onFeature" variant="meta">
            Retry loading photo
          </AppText>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CustomerAccount() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { query, online } = useCurrentAccount();
  const { theme, setMode } = useThemeMode();
  const { colors, sizes, space, radius, motion } = theme;
  const dark = theme.mode === 'dark';
  const AppearanceIcon = dark ? SunIcon : MoonIcon;
  const [preferenceError, setPreferenceError] = useState(false);
  const [switching, setSwitching] = useState(false);
  async function toggleAppearance() {
    setSwitching(true);
    const next = dark ? 'light' : 'dark';
    try {
      await preferences.saveTheme(next);
      setMode(next);
      setPreferenceError(false);
    } catch {
      setPreferenceError(true);
    } finally {
      setSwitching(false);
    }
  }
  return (
    <Screen bottomInset={false} style={{ gap: space[20] }}>
      <View style={[styles.header, { gap: space[12] }]}>
        <AppText variant="display" accessibilityRole="header">
          Account
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={dark ? 'Use light theme' : 'Use dark theme'}
          accessibilityState={{ busy: switching, disabled: switching }}
          disabled={switching}
          onPress={toggleAppearance}
          style={({ pressed }) => [
            styles.avatar,
            {
              width: sizes.touch,
              height: sizes.touch,
              borderRadius: radius.pill,
              borderColor: colors.controlBorder,
              borderWidth: 1,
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
      </View>
      {preferenceError ? (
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
      {query.data ? (
        <IdentityCard account={query.data} online={online} />
      ) : query.isPending && online ? (
        <LoadingState label="Loading your profile" />
      ) : null}
      <View style={{ gap: space[12] }}>
        <AppText variant="section" accessibilityRole="header">
          Settings
        </AppText>
        <View
          style={[
            styles.settingsGroup,
            { backgroundColor: colors.surface, borderRadius: radius.card },
          ]}
        >
          {settings.map(({ label, icon: Icon, route }, index) => (
            <React.Fragment key={route}>
              {index > 0 ? (
                <View
                  style={{
                    height: StyleSheet.hairlineWidth,
                    backgroundColor: colors.border,
                    marginLeft: space[16] + space[40] + space[12],
                    marginRight: space[16],
                  }}
                />
              ) : null}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={label}
                onPress={() => navigation.navigate(route)}
                style={({ pressed }) => [
                  styles.actionRow,
                  {
                    minHeight: sizes.control,
                    paddingHorizontal: space[16],
                    paddingVertical: space[8],
                    gap: space[12],
                    backgroundColor: pressed
                      ? colors.primarySoft
                      : colors.surface,
                  },
                ]}
              >
                <View
                  style={[
                    styles.avatar,
                    {
                      width: space[40],
                      height: space[40],
                      borderRadius: radius.control,
                      backgroundColor: colors.primarySoft,
                    },
                  ]}
                >
                  <Icon
                    size={sizes.smallIcon}
                    color={colors.primary}
                    accessible={false}
                  />
                </View>
                <AppText style={styles.settingLabel}>{label}</AppText>
                <ChevronRightIcon
                  size={sizes.smallIcon}
                  color={colors.muted}
                  accessible={false}
                />
              </Pressable>
            </React.Fragment>
          ))}
        </View>
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Sign out"
        onPress={signOut}
        style={({ pressed }) => [
          styles.actionRow,
          {
            minHeight: sizes.touch,
            paddingHorizontal: space[16],
            gap: space[12],
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <LogOutIcon
          size={sizes.icon}
          color={colors.danger}
          accessible={false}
        />
        <AppText variant="subtitle" color="danger">
          Sign out
        </AppText>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  actionRow: { flexDirection: 'row', alignItems: 'center', flexShrink: 1 },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  hero: { overflow: 'hidden' },
  photoRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  settingsGroup: { overflow: 'hidden' },
  settingLabel: { flex: 1, fontWeight: '600' },
});
