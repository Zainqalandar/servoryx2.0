import { YourReportsLink } from '../admin/ReportLinks';
import React, { useState } from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { AccountSettingsPage } from './AccountSettingsPage';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { MoonIcon, SunIcon, UserRoundIcon } from '../../components/icons';
import { KeyboardForm } from '../../components/Screen';
import { AppHeader, Card, StatusBadge } from '../../components/Surfaces';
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
import { VerificationUploads } from '../media/VerificationUploads';
import { notificationNavigation } from '../notifications/navigation';

const profile = z.object({
  name: z.string().trim().min(2, 'Enter at least two characters.').max(120),
});
const roles = {
  CUSTOMER: 'Customer',
  OWNER: 'Owner',
  MANAGER: 'Manager',
  ADMIN: 'Administrator',
};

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
  return embedded ? fields : (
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

export function ProfileScreen() {
  const { query, online } = useCurrentAccount();
  const { theme, setMode } = useThemeMode();
  const { colors, radius, sizes, space } = theme;
  const ThemeIcon = theme.mode === 'dark' ? SunIcon : MoonIcon;
  const [preferenceError, setPreferenceError] = useState(false);
  const toggleTheme = async () => {
    const next = theme.mode === 'dark' ? 'light' : 'dark';
    try {
      await preferences.saveTheme(next);
      setMode(next);
      setPreferenceError(false);
    } catch {
      setPreferenceError(true);
    }
  };
  return (
    <KeyboardForm topInset bottomInset={false}>
      <AppHeader title="Your profile" />
      <YourReportsLink />
      <Button
        label="Notifications"
        variant="secondary"
        onPress={() => {
          if (notificationNavigation.isReady())
            notificationNavigation.navigate('Notifications');
        }}
      />
      {!online ? <OfflineBanner /> : null}
      {query.isError ? (
        <ErrorState
          title="Could not refresh your profile"
          message={authMessage(query.error)}
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : null}
      {query.isPending && online ? (
        <LoadingState label="Loading your profile" />
      ) : null}
      {query.data ? (
        <>
          <Card>
            <View style={[styles.identity, { gap: space[12] }]}>
              <View
                style={[
                  styles.avatar,
                  {
                    backgroundColor: colors.primarySoft,
                    borderRadius: radius.control,
                    height: sizes.touch,
                    width: sizes.touch,
                  },
                ]}
              >
                <UserRoundIcon
                  size={sizes.smallIcon}
                  color={colors.primary}
                  accessible={false}
                />
              </View>
              <StatusBadge label={roles[query.data.role]} />
            </View>
            <AppText variant="section">{query.data.name}</AppText>
            <AppText variant="meta" color="muted">
              {query.data.email}
            </AppText>
          </Card>
          <ProfileEditor
            key={query.data.id}
            account={query.data}
            online={online}
          />
          {query.data.role === 'OWNER' ? (
            <VerificationUploads
              key={'verification-' + query.data.id}
              accountId={query.data.id}
              online={online}
            />
          ) : null}
        </>
      ) : null}
      <Card>
        <View style={[styles.row, { gap: space[12] }]}>
          <ThemeIcon
            size={sizes.smallIcon}
            color={colors.primary}
            accessible={false}
          />
          <AppText variant="subtitle">Appearance</AppText>
        </View>
        <Button
          label={theme.mode === 'dark' ? 'Use light theme' : 'Use dark theme'}
          variant="secondary"
          onPress={() => {
            toggleTheme();
          }}
        />
        {preferenceError ? (
          <AppText accessibilityRole="alert" color="danger">
            Could not save your preference.
          </AppText>
        ) : null}
      </Card>
      <Button
        label="Sign out"
        variant="secondary"
        onPress={() => {
          signOut();
        }}
      />
    </KeyboardForm>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
  },
  avatar: { justifyContent: 'center', alignItems: 'center' },
});
