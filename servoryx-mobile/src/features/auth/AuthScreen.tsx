import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm } from '../../components/Screen';
import { Card, Divider } from '../../components/Surfaces';
import { OfflineBanner } from '../../components/States';
import { TextField, PasswordField } from '../../components/TextField';
import { publicConfig } from '../../config/publicConfig';
import { copy } from '../../content/copy';
import { startSession, useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AuthBrand } from './AuthBrand';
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
  const { colors, motion, radius, sizes, space } = useAppTheme();
  const text = copy.auth;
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
  const title = registration
    ? company
      ? text.ownerSignUp
      : text.signUp
    : text.signIn;
  const description = registration
    ? company
      ? text.ownerSignUpDescription
      : text.signUpDescription
    : text.signInDescription;
  const switchLabel = registration ? text.signIn : text.createLink;
  return (
    <KeyboardForm>
      <AuthBrand company={company} />
      {registration ? null : (
        <Card feature>
          <View style={[styles.category, { gap: space[8] }]}>
            <View
              accessible={false}
              style={[
                styles.rule,
                { backgroundColor: colors.accent, width: space[16] },
              ]}
            />
            <AppText
              variant="label"
              color="featureMuted"
              style={styles.eyebrow}
            >
              {company ? text.companyCategory : text.customerCategory}
            </AppText>
          </View>
          <AppText variant="display" color="onFeature" style={styles.headline}>
            {company ? text.companyHeadline : text.customerHeadline}
          </AppText>
        </Card>
      )}
      <View style={{ gap: space[16] }}>
        <View style={{ gap: space[4] }}>
          <AppText variant="title" accessibilityRole="header">
            {title}
          </AppText>
          <AppText variant="meta" color="muted">
            {description}
          </AppText>
        </View>
        {!online ? <OfflineBanner /> : null}
        <View style={{ gap: space[16] }}>
          {registration ? (
            <Controller
              control={control}
              name="name"
              render={({ field, fieldState }) => (
                <TextField
                  label="Full name"
                  placeholder={text.namePlaceholder}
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
                placeholder={text.emailPlaceholder}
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
                autoComplete={
                  registration ? 'new-password' : 'current-password'
                }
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
            <View
              style={{
                backgroundColor: colors.dangerSoft,
                borderRadius: radius.control,
                padding: space[12],
              }}
            >
              <AppText
                accessibilityRole="alert"
                accessibilityLiveRegion="polite"
                variant="meta"
                color="danger"
              >
                {status}
              </AppText>
            </View>
          ) : null}
          <Button
            label={registration ? 'Create account' : text.signIn}
            loading={formState.isSubmitting}
            disabled={!online}
            onPress={() => {
              submit();
            }}
          />
        </View>
        <Divider />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={switchLabel}
          accessibilityState={{ disabled: formState.isSubmitting }}
          disabled={formState.isSubmitting}
          onPress={() => navigation.replace(registration ? 'SignIn' : 'SignUp')}
          style={({ pressed }) => [
            styles.switch,
            {
              gap: space[8],
              minHeight: sizes.touch,
              opacity:
                pressed || formState.isSubmitting ? motion.pressedOpacity : 1,
            },
          ]}
        >
          <AppText variant="meta" color="muted">
            {registration ? text.registered : text.newCustomer}
          </AppText>
          <AppText variant="meta" color="primary" style={styles.switchLabel}>
            {switchLabel}
          </AppText>
        </Pressable>
      </View>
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

const styles = StyleSheet.create({
  category: { flexDirection: 'row', alignItems: 'center' },
  rule: { height: 3, borderRadius: 2 },
  eyebrow: { letterSpacing: 0.8, textTransform: 'uppercase' },
  headline: { letterSpacing: -0.6 },
  switch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'center',
  },
  switchLabel: { fontWeight: '700', textAlign: 'center' },
});
