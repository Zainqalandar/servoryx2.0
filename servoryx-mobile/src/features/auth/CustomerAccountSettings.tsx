import React, { useEffect, useRef, useState } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { type NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { ArrowLeftIcon, ImageIcon } from '../../components/icons';
import { KeyboardForm } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
} from '../../components/States';
import { PasswordField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import { requestKey } from '../../services/requestKey';
import {
  accountKey,
  changeAccountPassword,
  updateAccountPhoto,
  useSession,
} from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  discardMedia,
  isSupportedPhoto,
  uploadMedia,
  type MediaRef,
  type SelectedFile,
} from '../media/mediaApi';
import { selectPhoto } from '../media/pickers';
import { authMessage } from './messages';
import { ProfileEditor, useCurrentAccount } from './ProfileScreen';

function SettingsPage({
  title,
  online,
  back,
  children,
}: React.PropsWithChildren<{
  title: string;
  online: boolean;
  back: () => void;
}>) {
  const { space } = useAppTheme();
  return (
    <KeyboardForm style={{ gap: space[16] }}>
      <View style={[styles.header, { gap: space[12] }]}>
        <IconButton
          label="Back to account"
          icon={ArrowLeftIcon}
          onPress={back}
        />
        <AppText variant="title" accessibilityRole="header">
          {title}
        </AppText>
      </View>
      {!online ? <OfflineBanner /> : null}
      {children}
    </KeyboardForm>
  );
}

export function CustomerEditProfile({
  navigation,
}: NativeStackScreenProps<AppStack, 'CustomerEditProfile'>) {
  const { query, online } = useCurrentAccount();
  return (
    <SettingsPage title="Edit profile" online={online} back={navigation.goBack}>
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
    </SettingsPage>
  );
}

type PhotoSelection = { file: SelectedFile; key: string; staged?: MediaRef };

export function CustomerChangePhoto({
  navigation,
}: NativeStackScreenProps<AppStack, 'CustomerChangePhoto'>) {
  const { session, online } = useSession();
  const { colors, space, radius } = useAppTheme();
  const client = useQueryClient();
  const active = useRef<AbortController | null>(null);
  const [selection, setSelection] = useState<PhotoSelection>();
  const [stage, setStage] = useState<'choosing' | 'saving'>();
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState<string>();
  const [saveFailed, setSaveFailed] = useState(false);
  const [saved, setSaved] = useState(false);
  const [savedUri, setSavedUri] = useState<string>();
  useEffect(() => {
    const cancel = () => active.current?.abort();
    const unregister = onSessionEnd(cancel);
    return () => {
      unregister();
      cancel();
    };
  }, []);

  async function choose() {
    if (active.current) return;
    const work = new AbortController();
    active.current = work;
    setStage('choosing');
    try {
      const file = await selectPhoto();
      if (!file || work.signal.aborted) return;
      setError(undefined);
      if (!isSupportedPhoto(file)) {
        setError('Choose a JPG, PNG or WebP photo up to 5 MB.');
        return;
      }
      const replaced = selection?.staged;
      setSelection({ file, key: requestKey() });
      setSaveFailed(false);
      setSaved(false);
      setSavedUri(undefined);
      if (replaced && online) {
        // A previous save may have completed even when its response was lost.
        // The server only discards staged media.
        await discardMedia(replaced, work.signal).catch(() => undefined);
      }
    } catch {
      if (!work.signal.aborted)
        setError(
          'Could not open a photo. Choose one available on this device.',
        );
    } finally {
      if (active.current === work) active.current = null;
      if (!work.signal.aborted) setStage(undefined);
    }
  }

  async function save() {
    if (active.current || !selection || !online || session.state !== 'active')
      return;
    const work = new AbortController();
    active.current = work;
    setStage('saving');
    setProgress(undefined);
    setError(undefined);
    setSaveFailed(false);
    const key = accountKey(session.accountId);
    try {
      const staged =
        selection.staged ??
        (
          await uploadMedia(
            { purpose: 'ACCOUNT_PHOTO' },
            selection.file,
            selection.key,
            work.signal,
            percent => {
              if (!work.signal.aborted) setProgress(percent);
            },
          )
        ).ref;
      if (work.signal.aborted) return;
      setSelection({ ...selection, staged });
      setProgress(undefined);
      await client.cancelQueries({ queryKey: key });
      const account = await updateAccountPhoto(staged.assetId, work.signal);
      if (work.signal.aborted) return;
      client.setQueryData(key, account);
      setSavedUri(selection.file.uri);
      setSelection(undefined);
      setSaved(true);
    } catch (problem) {
      if (work.signal.aborted) return;
      const code = problem instanceof ApiError ? problem.code : '';
      if (['CONFLICT', 'INVALID_MEDIA', 'PAYLOAD_TOO_LARGE'].includes(code)) {
        setSelection(undefined);
        setError('Choose a JPG, PNG or WebP photo up to 5 MB and try again.');
      } else {
        setSaveFailed(true);
        setError(
          code === 'MEDIA_UNAVAILABLE'
            ? 'Photo storage is temporarily unavailable. Try again shortly.'
            : authMessage(problem),
        );
      }
    } finally {
      if (active.current === work) active.current = null;
      if (!work.signal.aborted) {
        setProgress(undefined);
        setStage(undefined);
      }
    }
  }

  const uri = selection?.file.uri ?? savedUri;
  const photoSize = space[40] * 2 + space[32];
  return (
    <SettingsPage title="Change photo" online={online} back={navigation.goBack}>
      <View
        style={[
          styles.preview,
          {
            width: photoSize,
            height: photoSize,
            borderRadius: radius.pill,
            backgroundColor: colors.primarySoft,
          },
        ]}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={StyleSheet.absoluteFill}
            accessibilityLabel="Selected profile photo"
          />
        ) : (
          <ImageIcon
            size={space[32]}
            color={colors.primary}
            accessible={false}
          />
        )}
      </View>
      {error ? (
        <AppText color="danger" accessibilityRole="alert">
          {error}
        </AppText>
      ) : null}
      {saved ? (
        <AppText color="primary" accessibilityLiveRegion="polite">
          Profile photo saved.
        </AppText>
      ) : null}
      <Button
        label={selection || saved ? 'Choose another photo' : 'Choose photo'}
        variant="secondary"
        disabled={stage === 'saving'}
        loading={stage === 'choosing'}
        onPress={choose}
      />
      <Button
        label={
          progress !== undefined
            ? `Uploading ${progress}%`
            : saveFailed
            ? 'Retry save'
            : 'Save photo'
        }
        disabled={!selection || !online || stage === 'choosing'}
        loading={stage === 'saving'}
        onPress={save}
      />
    </SettingsPage>
  );
}

const passwordForm = z
  .object({
    currentPassword: z.string().min(1, 'Enter your current password.').max(128),
    newPassword: z.string().min(12, 'Use at least 12 characters.').max(128),
    confirmation: z.string().min(1, 'Re-enter your new password.').max(128),
  })
  .refine(form => form.currentPassword !== form.newPassword, {
    message: 'Choose a different password.',
    path: ['newPassword'],
  })
  .refine(form => form.newPassword === form.confirmation, {
    message: 'Passwords must match.',
    path: ['confirmation'],
  });

const passwordFields = [
  {
    name: 'currentPassword',
    label: 'Current password',
    placeholder: 'Enter current password',
    autoComplete: 'current-password',
  },
  {
    name: 'newPassword',
    label: 'New password',
    placeholder: 'At least 12 characters',
    autoComplete: 'new-password',
  },
  {
    name: 'confirmation',
    label: 'Confirm password',
    placeholder: 'Re-enter new password',
    autoComplete: 'new-password',
  },
] as const;

export function CustomerChangePassword({
  navigation,
}: NativeStackScreenProps<AppStack, 'CustomerChangePassword'>) {
  const { online } = useSession();
  const { control, handleSubmit, formState, setError, clearErrors } = useForm({
    resolver: zodResolver(passwordForm),
    defaultValues: { currentPassword: '', newPassword: '', confirmation: '' },
  });
  const submit = handleSubmit(async ({ currentPassword, newPassword }) => {
    if (!online) return;
    try {
      await changeAccountPassword(currentPassword, newPassword);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'CURRENT_PASSWORD_INCORRECT'
      ) {
        setError('currentPassword', {
          message: 'Current password is incorrect.',
        });
      } else {
        setError('root', { message: authMessage(error) });
      }
    }
  });
  return (
    <SettingsPage
      title="Change password"
      online={online}
      back={navigation.goBack}
    >
      <AppText color="muted">
        Changing your password signs you out on all devices.
      </AppText>
      {passwordFields.map(({ name, label, placeholder, autoComplete }) => (
        <Controller
          key={name}
          control={control}
          name={name}
          render={({ field, fieldState }) => (
            <PasswordField
              label={label}
              placeholder={placeholder}
              autoComplete={autoComplete}
              value={field.value}
              onBlur={field.onBlur}
              onChangeText={value => {
                clearErrors('root');
                field.onChange(value);
              }}
              maxLength={128}
              editable={!formState.isSubmitting}
              error={fieldState.error?.message}
            />
          )}
        />
      ))}
      {formState.errors.root ? (
        <AppText color="danger" accessibilityRole="alert">
          {formState.errors.root.message}
        </AppText>
      ) : null}
      <Button
        label="Update password"
        disabled={!online}
        loading={formState.isSubmitting}
        onPress={() => {
          submit();
        }}
      />
    </SettingsPage>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center' },
  preview: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
});
