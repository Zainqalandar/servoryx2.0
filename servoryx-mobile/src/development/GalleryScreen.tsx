import React, { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  ArrowRightIcon,
  LayoutDashboardIcon,
  MoonIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  SunIcon,
  UserRoundIcon,
} from '../components/icons';
import { AppText } from '../components/AppText';
import { Button, IconButton } from '../components/Button';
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
import { MediaGallery } from './MediaGallery';
import type { AudiencePreview } from '../app/navigation/types';
import {
  galleryCopy as text,
  rolePreviews,
  serviceOptions,
  stateOptions,
  type GalleryState,
} from './fixtures';

const roleIcons = {
  CUSTOMER: UserRoundIcon,
  OWNER: LayoutDashboardIcon,
  MANAGER: LayoutDashboardIcon,
  ADMIN: ShieldCheckIcon,
};

export function GalleryScreen({
  onPreview,
}: {
  onPreview: (target: AudiencePreview) => void;
}) {
  const { theme, setMode } = useThemeMode();
  const { colors, space, motion, radius, sizes } = theme;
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
      <View style={{ gap: space[12] }}>
        <SectionHeader title={text.navigationTitle} />
        <Card style={{ gap: space[0] }}>
          {rolePreviews.map((preview, index) => {
            const Icon = roleIcons[preview.target.role];
            return (
              <React.Fragment key={preview.target.role}>
                {index > 0 ? <Divider /> : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${preview.label}`}
                  accessibilityHint={preview.description}
                  onPress={() => onPreview(preview.target)}
                  style={({ pressed }) => [
                    styles.row,
                    {
                      gap: space[12],
                      minHeight: sizes.touch,
                      paddingVertical: space[12],
                      opacity: pressed ? motion.pressedOpacity : 1,
                    },
                  ]}
                >
                  <View
                    style={[
                      styles.iconTile,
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
                  <View style={styles.rowText}>
                    <AppText variant="subtitle">{preview.label}</AppText>
                    <AppText variant="meta" color="muted">
                      {preview.description}
                    </AppText>
                  </View>
                  <ArrowRightIcon
                    size={sizes.smallIcon}
                    color={colors.primary}
                    accessible={false}
                  />
                </Pressable>
              </React.Fragment>
            );
          })}
        </Card>
      </View>
      <MediaGallery />
      <SectionHeader title={text.controlsTitle} />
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
      <SectionHeader title={text.detailsTitle} />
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
      <SectionHeader title={text.statesTitle} />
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
  row: { flexDirection: 'row', alignItems: 'center' },
  rowText: { flex: 1 },
  iconTile: { alignItems: 'center', justifyContent: 'center' },
});
