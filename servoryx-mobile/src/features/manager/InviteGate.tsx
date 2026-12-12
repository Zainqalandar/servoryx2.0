import React, { useEffect, useRef, useState } from 'react';
import { BackHandler, Linking } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm } from '../../components/Screen';
import { OfflineBanner } from '../../components/States';
import { AppHeader, Card } from '../../components/Surfaces';
import { PasswordField } from '../../components/TextField';
import { publicConfig } from '../../config/publicConfig';
import { ApiError } from '../../services/http';
import { signOut, startSession, useSession } from '../../services/session';
import { authMessage } from '../auth/messages';
import { OwnerField, Stack } from '../owner/shared';
import { accessApi, parseInviteLink } from './accessApi';

export function useInviteLink() {
  const [link, setLink] = useState({
    token: null as string | null,
    sequence: 0,
  });
  useEffect(() => {
    if (publicConfig.audience !== 'COMPANY' || publicConfig.error) return;
    let current = true;
    let received = false;
    const subscription = Linking.addEventListener('url', ({ url }) => {
      const candidate = parseInviteLink(url);
      if (candidate) {
        received = true;
        setLink(currentLink =>
          currentLink.token === candidate
            ? currentLink
            : { token: candidate, sequence: currentLink.sequence + 1 },
        );
      }
    });
    Linking.getInitialURL()
      .then(url => {
        const candidate = parseInviteLink(url);
        if (current && !received && candidate)
          setLink({ token: candidate, sequence: 1 });
      })
      .catch(() => undefined);
    return () => {
      current = false;
      subscription.remove();
    };
  }, []);
  return {
    ...link,
    clear: () => setLink(current => ({ ...current, token: null })),
  };
}

const common = {
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .pipe(z.email('Enter your invited work email.')),
  name: z.string(),
};
const signIn = z.object({
  ...common,
  password: z.string().min(1, 'Enter your password.').max(128),
});
const enroll = signIn.extend({
  name: z.string().trim().min(2, 'Enter your full name.').max(120),
  password: z.string().min(12, 'Use at least 12 characters.').max(128),
});
function inviteError(error: unknown) {
  if (!(error instanceof ApiError))
    return 'Could not finish. Check your connection and retry.';
  if (error.status === 404)
    return 'This link is expired, revoked, already used or does not match your email. Ask your Owner for a new invitation.';
  if (error.status === 409)
    return 'This email already has an account or membership. Existing Managers can sign in to accept. Other account roles keep their current access.';
  if (error.status === 403)
    return 'This action requires an active Manager account. Check the account or contact your Owner.';
  if (error.status === 429)
    return 'Too many attempts. Wait a minute and try again.';
  return 'Could not finish. Check your connection and retry.';
}

export function InviteGate({
  token,
  close,
}: {
  token: string;
  close: () => void;
}) {
  const { session, online } = useSession();
  const [mode, setMode] = useState<'enroll' | 'signin'>('enroll');
  const [busy, setBusy] = useState(false);
  const [enrolled, setEnrolled] = useState(false);
  const [error, setError] = useState('');
  const [accepted, setAccepted] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const client = useQueryClient();
  const closeRef = useRef(close);
  closeRef.current = close;
  const active = session.state === 'active';
  const manager = active && session.role === 'MANAGER';
  const creating = mode === 'enroll' && !enrolled;
  const form = useForm<z.infer<typeof signIn>>({
    resolver: zodResolver(creating ? enroll : signIn),
    defaultValues: { email: '', name: '', password: '' },
  });

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (!controller.current) closeRef.current();
        return true;
      },
    );
    return () => {
      subscription.remove();
      controller.current?.abort();
      controller.current = null;
    };
  }, []);

  async function submit(work: (signal: AbortSignal) => Promise<void>) {
    if (!online || controller.current) return;
    const request = new AbortController();
    controller.current = request;
    setError('');
    setBusy(true);
    try {
      await work(request.signal);
    } finally {
      if (!request.signal.aborted) {
        setBusy(false);
        controller.current = null;
      }
    }
  }

  async function accept() {
    await submit(async signal => {
      try {
        await accessApi.accept(token, signal);
        if (!signal.aborted) {
          await client.invalidateQueries({ queryKey: ['manager'] });
          setAccepted(true);
        }
      } catch (failure) {
        if (!signal.aborted) setError(inviteError(failure));
      }
    });
  }
  const submitForm = form.handleSubmit(fields =>
    submit(async signal => {
      if (creating) {
        try {
          await accessApi.enroll({ ...fields, token }, signal);
          if (signal.aborted) return;
          setEnrolled(true);
          setMode('signin');
        } catch (failure) {
          if (!signal.aborted) setError(inviteError(failure));
          return;
        }
      }
      try {
        await startSession({ email: fields.email, password: fields.password });
        form.reset();
        if (creating || enrolled) {
          await client.invalidateQueries({ queryKey: ['manager'] });
          if (!signal.aborted) setAccepted(true);
        }
      } catch (failure) {
        if (!signal.aborted) setError(authMessage(failure));
      }
    }),
  );

  return (
    <KeyboardForm>
      <AppHeader title="Manager invitation" />
      {!online ? <OfflineBanner /> : null}
      <Card feature>
        <AppText variant="display" color="onFeature">
          {accepted ? 'Access added' : 'Join your work team'}
        </AppText>
        <AppText color="featureMuted">
          {accepted
            ? 'Open Assigned to see the work granted by your Owner.'
            : 'Use the work email that received this company invitation.'}
        </AppText>
      </Card>
      {error ? (
        <AppText accessibilityRole="alert" color="danger">
          {error}
        </AppText>
      ) : null}
      {accepted ? (
        <Button label="Continue to workspace" onPress={close} />
      ) : active ? (
        <Stack>
          {manager && !enrolled ? (
            <Button
              label="Accept invitation"
              loading={busy}
              disabled={!online}
              onPress={accept}
            />
          ) : null}
          {!manager ? (
            <AppText>
              This account has a different role. Sign in with the invited
              Manager account or create one with the invited email.
            </AppText>
          ) : null}
          <Button
            label="Use another account"
            variant="secondary"
            disabled={busy}
            onPress={() => {
              form.reset();
              setError('');
              setMode('signin');
              signOut();
            }}
          />
        </Stack>
      ) : (
        <Stack>
          <OwnerField
            control={form.control}
            name="email"
            label="Work email"
            autoCapitalize="none"
            keyboardType="email-address"
            maxLength={254}
            editable={!busy}
          />
          {creating ? (
            <OwnerField
              control={form.control}
              name="name"
              label="Full name"
              maxLength={120}
              editable={!busy}
            />
          ) : null}
          <Controller
            name="password"
            control={form.control}
            render={({ field, fieldState }) => (
              <PasswordField
                label="Password"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                editable={!busy}
                maxLength={128}
              />
            )}
          />
          <Button
            label={creating ? 'Create Manager account' : 'Sign in'}
            disabled={!online}
            loading={busy}
            onPress={() => {
              submitForm();
            }}
          />
          {!enrolled ? (
            <Button
              label={
                creating
                  ? 'Sign in to accept'
                  : 'Create an invited Manager account'
              }
              variant="secondary"
              disabled={busy}
              onPress={() => {
                setError('');
                form.clearErrors();
                setMode(creating ? 'signin' : 'enroll');
              }}
            />
          ) : null}
        </Stack>
      )}
      {!accepted ? (
        <Button
          label="Close invitation"
          variant="ghost"
          disabled={busy}
          onPress={close}
        />
      ) : null}
    </KeyboardForm>
  );
}
