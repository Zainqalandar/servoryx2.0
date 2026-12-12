import React, { useRef, useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ExpertiseMark } from '../../components/ExpertiseMark';
import { KeyboardForm } from '../../components/Screen';
import { Card, AppHeader } from '../../components/Surfaces';
import { OfflineBanner } from '../../components/States';
import { TextField, PasswordField } from '../../components/TextField';
import { publicConfig } from '../../config/publicConfig';
import { startSession, useSession } from '../../services/session';
import { authMessage } from './messages';
import type { AppStack } from '../../app/navigation/types';

const signIn = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254),
  password: z.string().min(1, 'Enter your password.').max(128),
  name: z.string(),
});
const signUp = signIn.extend({
  name: z.string().trim().min(2, 'Enter at least two characters.').max(120),
  password: z.string().min(12, 'Use at least 12 characters.').max(128),
});
type Props = NativeStackScreenProps<AppStack, 'SignIn' | 'SignUp'>;

export function AuthScreen({ navigation, route }: Props) {
  const registration = route.name === 'SignUp';
  const company = publicConfig.audience === 'COMPANY';
  const session = useSession(state => state.session);
  const online = useSession(state => state.online);
  const busy = useRef(false);
  const [failure, setFailure] = useState('');
  const { control, handleSubmit, reset, formState } = useForm({
    resolver: zodResolver(registration ? signUp : signIn),
    defaultValues: { email: '', password: '', name: '' },
  });
  const submit = handleSubmit(async values => {
    if (busy.current) return;
    busy.current = true;
    setFailure('');
    try {
      await startSession({
        email: values.email,
        password: values.password,
        ...(registration ? { name: values.name } : {}),
      });
      reset();
    } catch (error) {
      setFailure(authMessage(error));
    } finally {
      busy.current = false;
    }
  });
  const status =
    failure || (session.state === 'guest' ? session.notice : undefined);
  return (
    <KeyboardForm>
      <Card feature>
        <AppText variant="label" color="featureMuted">
          {company ? 'SERVORYX COMPANY' : 'SERVORYX CUSTOMER'}
        </AppText>
        <AppText variant="display" color="onFeature" accessibilityRole="header">
          {company
            ? 'Manage your service business'
            : 'Find local service professionals'}
        </AppText>
        <ExpertiseMark />
      </Card>
      <AppHeader
        title={
          registration
            ? company
              ? 'Create an Owner account'
              : 'Create your account'
            : 'Sign in'
        }
      />
      {!online ? <OfflineBanner /> : null}
      <Card>
        {registration ? (
          <Controller
            control={control}
            name="name"
            render={({ field, fieldState }) => (
              <TextField
                label="Full name"
                autoComplete="name"
                value={field.value}
                onChangeText={field.onChange}
                onBlur={field.onBlur}
                error={fieldState.error?.message}
                editable={!formState.isSubmitting}
              />
            )}
          />
        ) : null}
        <Controller
          control={control}
          name="email"
          render={({ field, fieldState }) => (
            <TextField
              label="Email address"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              error={fieldState.error?.message}
              editable={!formState.isSubmitting}
            />
          )}
        />
        <Controller
          control={control}
          name="password"
          render={({ field, fieldState }) => (
            <PasswordField
              label="Password"
              autoComplete={registration ? 'new-password' : 'current-password'}
              value={field.value}
              onChangeText={field.onChange}
              onBlur={field.onBlur}
              hint={registration ? 'At least 12 characters' : undefined}
              error={fieldState.error?.message}
              editable={!formState.isSubmitting}
            />
          )}
        />
        {status ? (
          <AppText accessibilityRole="alert" color="danger">
            {status}
          </AppText>
        ) : null}
        <Button
          label={registration ? 'Create account' : 'Sign in'}
          loading={formState.isSubmitting}
          disabled={!online}
          onPress={() => {
            submit();
          }}
        />
      </Card>
      <Button
        variant="secondary"
        label={registration ? 'I already have an account' : 'Create an account'}
        disabled={formState.isSubmitting}
        onPress={() => navigation.replace(registration ? 'SignIn' : 'SignUp')}
      />
      {__DEV__ ? (
        <Button
          variant="ghost"
          label="Development gallery"
          disabled={formState.isSubmitting}
          onPress={() => navigation.navigate('Development')}
        />
      ) : null}
    </KeyboardForm>
  );
}
