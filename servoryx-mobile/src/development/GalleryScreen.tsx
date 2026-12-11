import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import {
  ArrowRightIcon,
  MoonIcon,
  RotateCcwIcon,
  SunIcon,
} from '../components/icons';
import { AppText } from '../components/AppText';
import { Button, IconButton } from '../components/Button';
import { ExpertiseMark } from '../components/ExpertiseMark';
import { KeyboardForm } from '../components/Screen';
import { SelectField } from '../components/SelectField';
import { ConfirmSheet } from '../components/Sheet';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  PermissionChangedState,
  Skeleton,
  Toast,
  UnavailableState,
} from '../components/States';
import {
  AppHeader,
  Card,
  Divider,
  FilterChip,
  SectionHeader,
  StatusBadge,
} from '../components/Surfaces';
import {
  PasswordField,
  SearchField,
  TextArea,
  TextField,
} from '../components/TextField';
import { useThemeMode } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import type { AudiencePreview } from '../app/navigation/types';
import {
  galleryCopy as text,
  rolePreviews,
  serviceOptions,
  stateOptions,
  type GalleryState,
} from './fixtures';

export function GalleryScreen({
  onPreview,
}: {
  onPreview: (target: AudiencePreview) => void;
}) {
  const { theme, setMode } = useThemeMode();
  const { space, motion } = theme;
  const reduced = useReducedMotion();
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [notes, setNotes] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState<string>();
  const [service, setService] = useState<'PLUMBING' | 'ELECTRICAL'>('PLUMBING');
  const [state, setState] = useState<GalleryState>('error');
  const [retried, setRetried] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [notice, setNotice] = useState(false);

  function checkExample() {
    setError(name.trim() ? undefined : text.fieldError);
    setNotice(Boolean(name.trim()));
  }
  function resetExample() {
    setName('');
    setPassword('');
    setNotes('');
    setSearch('');
    setError(undefined);
    setService('PLUMBING');
    setNotice(false);
    setConfirm(false);
  }

  return (
    <KeyboardForm>
      <AppHeader
        title={text.title}
        eyebrow={text.eyebrow}
        action={
          <IconButton
            label={theme.mode === 'light' ? text.dark : text.light}
            icon={theme.mode === 'light' ? MoonIcon : SunIcon}
            onPress={() => setMode(theme.mode === 'light' ? 'dark' : 'light')}
          />
        }
      />
      <AppText variant="meta" color="muted">
        {text.notice}
      </AppText>
      <Animated.View
        entering={
          reduced
            ? undefined
            : FadeIn.duration(motion.normal).reduceMotion(ReduceMotion.System)
        }
      >
        <Card feature>
          <AppText variant="label" color="featureMuted">
            {text.heroEyebrow}
          </AppText>
          <AppText
            variant="display"
            color="onFeature"
            accessibilityRole="header"
          >
            {text.heroTitle}
          </AppText>
          <AppText color="featureMuted">{text.heroBody}</AppText>
          <ExpertiseMark />
        </Card>
      </Animated.View>
      <SectionHeader
        title={text.controlsTitle}
        description={text.controlsBody}
      />
      <Card>
        <TextField
          label={text.fieldLabel}
          value={name}
          onChangeText={setName}
          placeholder={text.fieldPlaceholder}
          hint={text.fieldHint}
          error={error}
          autoComplete="organization"
        />
        <PasswordField
          label={text.passwordLabel}
          value={password}
          onChangeText={setPassword}
          autoComplete="off"
        />
        <TextArea
          label={text.notesLabel}
          value={notes}
          onChangeText={setNotes}
          placeholder={text.notesPlaceholder}
        />
        <SearchField
          label={text.searchLabel}
          value={search}
          onChangeText={setSearch}
        />
        <SelectField
          label={text.serviceLabel}
          value={service}
          options={serviceOptions}
          onChange={setService}
        />
        <Button
          label={text.check}
          icon={ArrowRightIcon}
          onPress={checkExample}
        />
        <Button label={text.checking} loading />
        <Button label={text.disabled} disabled />
        <Button
          label={text.sheetButton}
          variant="secondary"
          icon={RotateCcwIcon}
          onPress={() => setConfirm(true)}
        />
      </Card>
      {notice ? (
        <Toast message={text.validMessage} onDismiss={() => setNotice(false)} />
      ) : null}
      <SectionHeader title={text.detailsTitle} description={text.detailsBody} />
      <Card>
        <AppText variant="subtitle">{text.longText}</AppText>
        <Divider />
        <View style={[styles.wrap, { gap: space[8] }]}>
          <StatusBadge label={text.verified} verified tone="success" />
          <StatusBadge label={text.pending} tone="warning" />
          <StatusBadge label={text.rejected} tone="danger" />
        </View>
        <View style={[styles.wrap, { gap: space[8] }]}>
          {serviceOptions.map(option => (
            <FilterChip
              key={option.value}
              label={option.label}
              selected={service === option.value}
              onPress={() => setService(option.value)}
            />
          ))}
        </View>
      </Card>
      <SectionHeader title={text.statesTitle} description={text.statesBody} />
      <SelectField
        label={text.stateLabel}
        value={state}
        options={stateOptions}
        onChange={value => {
          setState(value);
          setRetried(false);
        }}
      />
      {state === 'error' ? (
        retried ? (
          <EmptyState title={text.retryTitle} message={text.retryBody} />
        ) : (
          <ErrorState
            title={text.errorTitle}
            message={text.errorBody}
            onRetry={() => setRetried(true)}
          />
        )
      ) : null}
      {state === 'loading' ? (
        <Card>
          <LoadingState label={text.loading} />
          <Skeleton label={text.loading} />
        </Card>
      ) : null}
      {state === 'empty' ? (
        <EmptyState title={text.emptyTitle} message={text.emptyBody} />
      ) : null}
      {state === 'offline' ? <OfflineBanner /> : null}
      {state === 'unavailable' ? (
        <UnavailableState
          title={text.unavailableTitle}
          message={text.unavailableBody}
        />
      ) : null}
      {state === 'permission' ? (
        retried ? (
          <UnavailableState title={text.retryTitle} message={text.retryBody} />
        ) : (
          <PermissionChangedState
            title={text.permissionTitle}
            message={text.permissionBody}
            onRefresh={() => setRetried(true)}
          />
        )
      ) : null}
      <SectionHeader
        title={text.navigationTitle}
        description={text.navigationBody}
      />
      {rolePreviews.map(preview => (
        <Card key={preview.target.role}>
          <AppText variant="subtitle">{preview.label}</AppText>
          <AppText variant="meta" color="muted">
            {preview.description}
          </AppText>
          <Button
            label={`Preview ${preview.label}`}
            variant="ghost"
            icon={ArrowRightIcon}
            onPress={() => onPreview(preview.target)}
          />
        </Card>
      ))}
      <ConfirmSheet
        visible={confirm}
        title={text.confirmTitle}
        message={text.confirmBody}
        confirmLabel={text.confirmAction}
        onClose={() => setConfirm(false)}
        onConfirm={resetExample}
      />
    </KeyboardForm>
  );
}
const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
