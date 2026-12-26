import React, { createContext, useContext, useRef, useState } from 'react';
import { StyleSheet, Switch, View } from 'react-native';
import {
  Controller,
  type Control,
  type FieldPath,
  type FieldValues,
  type UseFormSetError,
} from 'react-hook-form';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ChevronDownIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import { Card, FilterChip, SectionHeader } from '../../components/Surfaces';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
  PermissionChangedState,
  UnavailableState,
} from '../../components/States';
import {
  TextArea,
  TextField,
  type TextFieldProps,
} from '../../components/TextField';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { BackHeader, formattedPrice, PageFooter } from '../discovery/parts';
import type { Company, Money } from './contracts';
import { createCatalogueClient, missingRecord, ownerApi } from './ownerApi';
import { ownerKey, useCompany, useOwnerScope } from './queries';

export const typeLabel = {
  PLUMBING: 'Plumbing',
  ELECTRICAL: 'Electrical',
} as const;
export const verificationLabel = {
  DRAFT: 'Draft',
  PENDING_REVIEW: 'Pending review',
  CORRECTION_REQUIRED: 'Correction required',
  REJECTED: 'Rejected',
  VERIFIED: 'Verified',
  APPROVED: 'Approved',
} as const;
export const canOperate = (
  company: Company | null | undefined,
): company is Company & { active: true; verificationStatus: 'VERIFIED' } =>
  !!company?.active && company.verificationStatus === 'VERIFIED';
export const canEditCompany = (company: Company) =>
  company.active &&
  ['DRAFT', 'CORRECTION_REQUIRED', 'VERIFIED'].includes(
    company.verificationStatus,
  );
export const canSubmitCompany = (company: Company) =>
  company.active &&
  ['DRAFT', 'CORRECTION_REQUIRED'].includes(company.verificationStatus);
export const scopeLost = (error: unknown) =>
  error instanceof ApiError && [401, 403, 404].includes(error.status ?? 0);
export const priceLabel = (price: Money | null | undefined) =>
  price ? formattedPrice(price) : 'Unavailable';
const fieldMessages: Record<string, string> = {
  currency_mismatch:
    'Select a compatible currency or update the affected branch-service prices.',
  incompatible_price: 'An enabled service needs a compatible price.',
};

export function OwnerHeader({
  title,
  scope,
  back,
  inline = false,
}: {
  title: string;
  scope?: string[];
  back: () => void;
  inline?: boolean;
}) {
  return (
    <Stack>
      <BackHeader title={title} onBack={back} inline={inline} />
      {scope?.length ? (
        <AppText variant="meta" color="muted">
          {scope.join(' / ')}
        </AppText>
      ) : null}
    </Stack>
  );
}

export function Stack({ children }: React.PropsWithChildren) {
  const { space } = useAppTheme();
  return <View style={{ gap: space[12] }}>{children}</View>;
}

export function OwnerField<T extends FieldValues>({
  control,
  name,
  area,
  ...props
}: Omit<TextFieldProps, 'value' | 'onChangeText' | 'onBlur' | 'error'> & {
  control: Control<T>;
  name: FieldPath<T>;
  area?: boolean;
}) {
  const Input = area ? TextArea : TextField;
  return (
    <Controller
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Input
          {...props}
          ref={field.ref}
          value={typeof field.value === 'string' ? field.value : ''}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
        />
      )}
    />
  );
}

export function OwnerToggle({
  label,
  checked,
  change,
  disabled,
}: {
  label: string;
  checked: boolean;
  change: (value: boolean) => void;
  disabled?: boolean;
}) {
  const { space } = useAppTheme();
  return (
    <View style={[styles.toggle, { gap: space[12] }]}>
      <AppText variant="label" style={styles.flex}>
        {label}
      </AppText>
      <Switch
        accessibilityLabel={label}
        value={checked}
        onValueChange={change}
        disabled={disabled}
      />
    </View>
  );
}

export function OwnerChoice<T extends string>({
  label,
  value,
  options,
  onChange,
  disabled,
  disclosure = false,
}: {
  label: string;
  value: T;
  options: ReadonlyArray<{ value: T; label: string }>;
  onChange: (value: T) => void;
  disabled?: boolean;
  disclosure?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { space } = useAppTheme();
  const selected = options.find(option => option.value === value)?.label;
  return (
    <Stack>
      <AppText variant="label">{label}</AppText>
      <Button
        label={selected ?? 'Choose a value'}
        accessibilityLabel={label + ': ' + (selected ?? 'Choose a value')}
        variant="secondary"
        icon={disclosure ? ChevronDownIcon : undefined}
        disabled={disabled}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(current => !current)}
      />
      {open ? (
        <View style={[styles.choices, { gap: space[8] }]}>
          {options.map(option => (
            <FilterChip
              key={option.value}
              label={option.label}
              selection="radio"
              selected={option.value === value}
              disabled={disabled}
              onPress={() => {
                onChange(option.value);
                setOpen(false);
              }}
            />
          ))}
        </View>
      ) : null}
    </Stack>
  );
}

export function FetchState({
  label,
  pending,
  error,
  retry,
}: {
  label: string;
  pending?: boolean;
  error?: unknown;
  retry: () => void;
}) {
  const online = useSession(state => state.online);
  if (error instanceof ApiError && [401, 403].includes(error.status ?? 0)) {
    return (
      <PermissionChangedState
        title="Access changed"
        message="Reload to check your current Owner permissions."
        onRefresh={retry}
      />
    );
  }
  if (missingRecord(error))
    return (
      <UnavailableState
        title="Record unavailable"
        message="Go back to your workspace and choose an available record."
      />
    );
  if (error)
    return (
      <ErrorState
        title={'Could not load ' + label}
        message="Check your connection and retry."
        onRetry={retry}
      />
    );
  if (pending && online) return <LoadingState label={'Loading ' + label} />;
  if (pending) return <OfflineBanner />;
  return null;
}

export function PageControls({
  query,
}: {
  query: {
    hasNextPage: boolean;
    isFetchingNextPage: boolean;
    isFetchNextPageError: boolean;
    fetchNextPage: () => unknown;
  };
}) {
  return (
    <PageFooter
      more={query.hasNextPage}
      pending={query.isFetchingNextPage}
      failed={query.isFetchNextPageError}
      load={() => {
        query.fetchNextPage();
      }}
    />
  );
}

export function VerifiedOperation({
  title,
  back,
  children,
}: {
  title: string;
  back: () => void;
  children: (company: Company) => React.ReactNode;
}) {
  const query = useCompany();
  if (!scopeLost(query.error) && canOperate(query.data))
    return <>{children(query.data)}</>;
  return (
    <Screen bottomInset={false}>
      <OwnerHeader title={title} back={back} />
      <FetchState
        label="company status"
        pending={query.isPending}
        error={query.error}
        retry={() => {
          query.refetch();
        }}
      />
      {!query.isPending && !query.error ? (
        <>
          <UnavailableState
            title="Business setup unavailable"
            message={
              query.data?.active === false
                ? 'This company is inactive.'
                : 'Your company needs approved verification to manage businesses, branches and services.'
            }
          />
          <Button
            label="Refresh company status"
            variant="secondary"
            onPress={() => {
              query.refetch();
            }}
            loading={query.isFetching}
          />
        </>
      ) : null}
    </Screen>
  );
}

export const OperationsScope = createContext<{
  key: readonly unknown[];
  api: ReturnType<typeof createCatalogueClient>;
  onDenied: () => void;
  signal: AbortSignal;
} | null>(null);

export function useOperations() {
  const manager = useContext(OperationsScope);
  const account = useOwnerScope();
  return manager ?? { key: ownerKey(account), api: ownerApi };
}

export function useOwnerWrite<T>() {
  const client = useQueryClient();
  const account = useOwnerScope();
  const manager = useContext(OperationsScope);
  const online = useSession(state => state.online);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const mutation = useMutation<T, Error, () => Promise<T>>({
    mutationFn: execute => execute(),
    networkMode: 'always',
    retry: false,
  });
  async function run(
    work: () => Promise<T>,
    success?: (value: T) => void,
    failure?: (error: unknown) => void,
  ) {
    if (
      busy.current ||
      !online ||
      (!account && !manager) ||
      manager?.signal.aborted
    )
      return;
    busy.current = true;
    setSaving(true);
    try {
      const result = await mutation.mutateAsync(work);
      if (manager?.signal.aborted) return;
      success?.(result);
      client.invalidateQueries({ queryKey: manager?.key ?? ownerKey(account) });
    } catch (error) {
      if (manager?.signal.aborted) return;
      if (manager && scopeLost(error)) {
        manager.onDenied();
        return;
      }
      failure?.(error);
      if (
        error instanceof ApiError &&
        [403, 404, 409].includes(error.status ?? 0)
      )
        client.invalidateQueries({
          queryKey: [...ownerKey(account), 'company'],
        });
    } finally {
      busy.current = false;
      setSaving(false);
    }
  }
  return {
    run,
    error: mutation.error,
    busy: saving || mutation.isPending,
    online,
  };
}

export function applyFieldErrors<T extends FieldValues>(
  error: unknown,
  setError: UseFormSetError<T>,
  fields: Record<string, FieldPath<T>>,
) {
  if (!(error instanceof ApiError)) return;
  for (const issue of error.details) {
    const field = fields[issue.path] ?? fields[issue.path.split('.')[0]];
    if (field)
      setError(field, {
        type: 'server',
        message: fieldMessages[issue.code] ?? 'Check this value and try again.',
      });
  }
}

export function SaveFeedback({
  error,
  conflict,
  fallback = 'Could not save. Your changes are still here. Try again.',
}: {
  error: unknown;
  conflict?: string;
  fallback?: string;
}) {
  if (!error) return null;
  const status = error instanceof ApiError ? error.status : undefined;
  const message =
    status === 403 || status === 401
      ? 'Your access changed. Refresh your company status.'
      : status === 409
      ? conflict ??
        'The record changed. Review the latest status before retrying.'
      : status === 400
      ? 'Check the form values and try again.'
      : fallback;
  return (
    <AppText
      color="danger"
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
    >
      {message}
    </AppText>
  );
}

export function ConfirmDeactivate({
  label,
  kind,
  open,
  close,
  confirm,
  pending,
  online,
  error,
}: {
  label: string;
  kind: 'branch' | 'service';
  open: boolean;
  close: () => void;
  confirm: () => void;
  pending: boolean;
  online: boolean;
  error: unknown;
}) {
  if (!open) return null;
  return (
    <Card>
      <SectionHeader title={'Deactivate ' + kind + '?'} />
      <AppText>
        {label} will stop accepting new inquiries and disappear from discovery.
        Existing records stay available.
      </AppText>
      <SaveFeedback error={error} />
      <Button
        label={'Keep ' + kind}
        variant="secondary"
        disabled={pending}
        onPress={close}
      />
      <Button
        label={'Deactivate ' + kind}
        variant="destructive"
        disabled={!online}
        loading={pending}
        onPress={confirm}
      />
    </Card>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap' },
  toggle: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  flex: { flex: 1 },
});
