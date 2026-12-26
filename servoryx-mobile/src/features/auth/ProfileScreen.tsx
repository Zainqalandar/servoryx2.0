import {
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { AccountSettingsPage } from './AccountSettingsPage';
import { Image, StyleSheet, Switch, View } from 'react-native';
import { z } from 'zod';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  MoonIcon,
  UserPenIcon,
  LayersIcon,
  ListIcon,
  ShieldCheckIcon,
  BellIcon,
  LogOutIcon,
} from '../../components/icons';
import { Screen } from '../../components/Screen';
import { AppHeader, Card } from '../../components/Surfaces';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { TextField } from '../../components/TextField';
import { useThemeMode } from '../../theme/ThemeProvider';
import { preferences } from '../../services/storage';
import {
  accountKey,
  currentAccount,
  signOut,
  updateProfile,
  useSession,
} from '../../services/session';
import type { Account } from '../../services/authContracts';
import { authMessage } from './messages';
import { ApiError } from '../../services/http';
const profile = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.').max(120),
});
export function ProfileEditor({
  account,
  online,
  embedded = false,
}: {
  account: Account;
  online: boolean;
  embedded?: boolean;
}) {
  const client = useQueryClient();
  const { control, handleSubmit, formState, reset } = useForm({
    resolver: zodResolver(profile),
    defaultValues: { name: account.name },
  });
  const mutation = useMutation({ mutationFn: updateProfile });
  const [saved, setSaved] = useState(false);
  const submit = handleSubmit(async ({ name }) => {
    setSaved(false);
    try {
      // A slow profile read must not replace the result of this save.
      await client.cancelQueries({ queryKey: accountKey(account.id) });
      const updated = await mutation.mutateAsync(name);
      const { session } = useSession.getState();
      if (session.state !== 'active' || session.accountId !== account.id)
        return;
      client.setQueryData(accountKey(updated.id), updated);
      reset({ name: updated.name });
      setSaved(true);
    } catch {
      /* The mutation's typed error drives the form feedback. */
    }
  });
  const error =
    mutation.error instanceof ApiError && mutation.error.code === 'CONFLICT'
      ? 'Your profile changed. Refresh and try again.'
      : mutation.error && authMessage(mutation.error);
  const fields = (
    <>
      <Controller
        control={control}
        name="name"
        render={({ field, fieldState }) => (
          <TextField
            label="Full name"
            value={field.value}
            onChangeText={value => {
              setSaved(false);
              field.onChange(value);
            }}
            onBlur={field.onBlur}
            error={fieldState.error?.message}
            editable={!formState.isSubmitting}
          />
        )}
      />
      {error ? (
        <AppText accessibilityRole="alert" color="danger">
          {error}
        </AppText>
      ) : null}
      {saved ? (
        <AppText accessibilityLiveRegion="polite" color="primary">
          Profile saved.
        </AppText>
      ) : null}
      <Button
        label="Save profile"
        disabled={!online || !formState.isDirty}
        loading={formState.isSubmitting}
        onPress={() => {
          submit();
        }}
      />
    </>
  );
  return embedded ? (
    fields
  ) : (
    <Card>
      <AppText variant="subtitle">Personal details</AppText>
      {fields}
    </Card>
  );
}

export function useCurrentAccount() {
  const { session, online } = useSession();
  const id = session.state === 'active' ? session.accountId : '';
  const query = useQuery({
    queryKey: accountKey(id),
    enabled: !!id,
    queryFn: ({ signal }) => currentAccount(signal),
  });
  return { query, online };
}

export function EditProfileScreen() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { query, online } = useCurrentAccount();
  return (
    <AccountSettingsPage
      title="Edit profile"
      online={online}
      back={navigation.goBack}
    >
      {query.data ? (
        <ProfileEditor
          key={query.data.id}
          account={query.data}
          online={online}
          embedded
        />
      ) : null}
      {!query.data && query.isError ? (
        <ErrorState
          title="Could not load your profile"
          message={authMessage(query.error)}
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : null}
      {query.isPending && online ? (
        <LoadingState label="Loading your profile" />
      ) : null}
    </AccountSettingsPage>
  );
}

export function AdminMore() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const { query, online } = useCurrentAccount();
  const { theme, setMode } = useThemeMode();
  const { colors, sizes, space } = theme;
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  async function toggle(dark: boolean) {
    setSaving(true);
    try {
      const next = dark ? 'dark' : 'light';
      await preferences.saveTheme(next);
      setMode(next);
      setFailed(false);
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <Screen bottomInset={false} style={{ gap: space[20] }}>
      <AppHeader title="More" display />
      {!online ? <OfflineBanner /> : null}
      {query.isError ? (
        <ErrorState
          title="Could not load your profile"
          message={authMessage(query.error)}
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : query.data ? (
        <CompanyHero>
          <View style={[styles.row, { gap: space[8] }]}>
            <View style={[styles.fill, { gap: space[4] }]}>
              <View style={[styles.row, { gap: space[4] }]}>
                <ShieldCheckIcon
                  size={sizes.smallIcon}
                  color={colors.featureProgress}
                  accessible={false}
                />
                <AppText
                  variant="label"
                  color="featureProgress"
                  style={styles.fill}
                >
                  Administrator
                </AppText>
              </View>
              <AppText variant="title" color="onFeature">
                {query.data.name}
              </AppText>
              <AppText
                variant="meta"
                color="featureMuted"
                textBreakStrategy="simple"
              >
                {query.data.email}
              </AppText>
            </View>
            <Image
              source={require('../../assets/admin-shield.png')}
              accessible={false}
              style={{
                width: sizes.avatar + space[32],
                height: sizes.avatar + space[32],
              }}
            />
          </View>
        </CompanyHero>
      ) : online ? (
        <LoadingState label="Loading your profile" />
      ) : null}
      <CompanyGroup title="My account">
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
        <View style={[styles.row, { paddingRight: space[12] }]}>
          <View style={styles.fill}>
            <CompanyRow title="Dark mode" icon={MoonIcon} />
          </View>
          <Switch
            accessibilityLabel="Dark mode"
            disabled={saving}
            value={theme.mode === 'dark'}
            onValueChange={toggle}
            trackColor={{ true: colors.primary, false: colors.controlBorder }}
          />
        </View>
      </CompanyGroup>
      {failed ? (
        <AppText color="danger" accessibilityRole="alert">
          Could not save your preference. Try again.
        </AppText>
      ) : null}
      <CompanyGroup title="Platform records">
        <CompanyRow
          title="Accounts and listings"
          icon={LayersIcon}
          onPress={() => navigation.navigate('AdminRecords')}
        />
        <CompanyRow
          title="Service categories"
          icon={ListIcon}
          onPress={() =>
            navigation.navigate('AdminRecords', { kind: 'CATEGORY' })
          }
        />
      </CompanyGroup>
      <CompanyRow
        title="Sign out"
        tone="danger"
        icon={LogOutIcon}
        onPress={() => {
          signOut();
        }}
      />
    </Screen>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
});
