import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  useInfiniteQuery,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import { RotateCcwIcon, ShieldCheckIcon } from '../../components/icons';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { PageFooter, PublicList } from '../discovery/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { useAppTheme } from '../../theme/ThemeProvider';
import { AdminGraphic, AdminHeading, AdminTile } from './AdminVisuals';
import {
  decisionNote,
  type Audit,
  type ModerationState,
  type RecordKind,
  type ReportKind,
} from './api';

export const formatStatus = (status: string) =>
  status
    .toLowerCase()
    .replaceAll('_', ' ')
    .replace(/^./, first => first.toUpperCase());
const utcDate = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'UTC',
});
const utcClock = new Intl.DateTimeFormat(undefined, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
  timeZone: 'UTC',
});
export const showDate = (date: string) => {
  const value = new Date(date);
  return utcDate.format(value) + ' · ' + utcClock.format(value) + ' UTC';
};
export const kindLabel: Record<RecordKind | ReportKind, string> = {
  ACCOUNT: 'Account',
  COMPANY: 'Company',
  BUSINESS: 'Business',
  BRANCH: 'Branch',
  SERVICE: 'Service',
  PRODUCT: 'Product',
  CATEGORY: 'Service category',
  REVIEW: 'Review',
  MESSAGE: 'Conversation message',
};
export const reportHeading = (kind: ReportKind) =>
  kind === 'REVIEW' ? 'Published review' : kindLabel[kind];
export function StateBadge({ value }: { value: string }) {
  return (
    <StatusBadge
      label={formatStatus(value)}
      tone={
        [
          'VERIFIED',
          'APPROVED',
          'RESOLVED',
          'ACTIVE',
          'VISIBLE',
          'OPEN',
        ].includes(value)
          ? 'success'
          : ['BLOCKED', 'REMOVED', 'REJECTED', 'DISABLED'].includes(value)
          ? 'danger'
          : ['PENDING_REVIEW', 'UNDER_REVIEW', 'CORRECTION_REQUIRED'].includes(
              value,
            )
          ? 'warning'
          : 'neutral'
      }
    />
  );
}

export function operationError(error: unknown) {
  if (error instanceof ApiError && error.status === 409)
    return 'The record has changed or the value is already in use. Refresh before trying again.';
  if (denied(error)) return 'Your access or the current record has changed.';
  return 'Could not save. Your input is still here. Check your connection and try again.';
}

export function useOperation() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => {
    const cancel = () => active.current?.abort();
    const remove = onSessionEnd(cancel);
    return () => {
      cancel();
      remove();
    };
  }, []);
  async function run<T>(
    write: (signal: AbortSignal) => Promise<T>,
    onSaved: (data: T) => void,
  ) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setBusy(true);
    setError(undefined);
    try {
      const data = await write(controller.signal);
      if (!controller.signal.aborted) onSaved(data);
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure);
    } finally {
      active.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  return { busy, error, run, clear: () => setError(undefined) };
}

export function useAdminData<T>(
  parts: readonly string[],
  read: (signal: AbortSignal) => Promise<T>,
) {
  const account = useInquiryAccount();
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const client = useQueryClient();
  const key = ['admin', account, ...parts];
  const enabled = !!account && online && focused;
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => read(signal),
    enabled,
    refetchInterval: enabled ? 12000 : false,
  });
  const blocked = denied(query.error);
  return {
    key,
    query,
    online,
    blocked,
    data:
      enabled &&
      !query.error &&
      (!query.isFetching || query.isFetchedAfterMount)
        ? query.data
        : undefined,
    saved: (data: T) => {
      client.setQueryData(key, data);
      client.invalidateQueries({
        predicate: cached =>
          cached.queryKey[0] === 'admin' && cached.queryKey[2] !== parts[0],
      });
    },
  };
}

export function LoadPanel({
  label,
  online,
  blocked,
  failed,
  pending,
  retry,
}: {
  label: string;
  online: boolean;
  blocked?: boolean;
  failed?: unknown;
  pending?: boolean;
  retry: () => void;
}) {
  if (!online) return <OfflineBanner />;
  if (blocked)
    return (
      <UnavailableState
        title="Access unavailable"
        message="Return to your Admin workspace and select an available record."
      />
    );
  if (failed)
    return (
      <ErrorState
        title={'Could not load ' + label}
        message="Check your connection and try again."
        onRetry={retry}
      />
    );
  if (pending) return <LoadingState label={'Loading ' + label + '…'} />;
  return null;
}

export function Queue<T extends { id: string }>({
  title,
  parts,
  read,
  render,
  header,
  renderListHeader,
  search,
  inTab = false,
  privateAdmin = true,
  heading,
  dock,
}: {
  title: string;
  parts: readonly string[];
  read: (
    cursor: string | null,
    signal: AbortSignal,
  ) => Promise<{
    items: T[];
    page: { nextCursor: string | null };
    total?: number;
  }>;
  render: (item: T) => React.ReactElement;
  header: React.ReactNode;
  renderListHeader?: (total: number | undefined) => React.ReactNode;
  search?: { term: string; pending: boolean };
  inTab?: boolean;
  privateAdmin?: boolean;
  heading?: React.ReactElement;
  dock?: React.ReactElement;
}) {
  const { space } = useAppTheme();
  const account = useInquiryAccount();
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const query = useInfiniteQuery({
    queryKey: [privateAdmin ? 'admin' : 'my-reports', account, ...parts],
    queryFn: ({ pageParam, signal }) => read(pageParam, signal),
    initialPageParam: null as string | null,
    getNextPageParam: page => page.page.nextCursor ?? undefined,
    enabled: online && focused && !!account && !search?.pending,
  });
  const failed = query.isError && !query.isFetchNextPageError;
  const pages =
    online &&
    (focused || parts[0] === 'records') &&
    !failed &&
    !search?.pending &&
    (!query.isFetching || query.isFetchedAfterMount)
      ? query.data?.pages
      : undefined;
  const items = Array.from(
    new Map(
      pages?.flatMap(page => page.items.map(item => [item.id, item] as const)),
    ).values(),
  );
  return (
    <PublicList
      bottomInset={!inTab && !dock}
      heading={heading}
      dock={dock}
      header={
        <View style={{ gap: space[16] }}>
          {header}
          {renderListHeader?.(pages?.at(-1)?.total)}
        </View>
      }
      items={items}
      identify={item => item.id}
      render={({ item }) => render(item)}
      empty={
        search?.pending && online && focused ? (
          <LoadingState label={`Searching ${title}…`} />
        ) : !items.length &&
        query.isSuccess &&
        online &&
        focused &&
        !query.isFetching ? (
          <EmptyState
            title={search?.term ? 'No matching records' : 'No records here'}
            message={
              search?.term
                ? 'Try a different search.'
                : 'Records that match this selection will appear here.'
            }
          />
        ) : (
          <LoadPanel
            label={title}
            online={online}
            blocked={denied(query.error)}
            failed={failed && query.error}
            pending={query.isPending || query.isFetching}
            retry={() => {
              query.refetch();
            }}
          />
        )
      }
      footer={
        items.length && online && !failed ? (
          <PageFooter
            more={query.hasNextPage}
            pending={query.isFetchingNextPage}
            failed={query.isFetchNextPageError}
            load={() => {
              query.fetchNextPage();
            }}
          />
        ) : undefined
      }
      refreshing={query.isRefetching && !query.isFetchingNextPage}
      onRefresh={
        online
          ? () => {
              query.refetch();
            }
          : undefined
      }
    />
  );
}

export function AuditHistory({ items }: { items: Audit }) {
  const { space } = useAppTheme();
  if (!items.length) return null;
  return (
    <View style={{ gap: space[8] }}>
      <SectionHeader title="Audit trail" />
      {items.map(item => (
        <AdminTile
          key={item.id}
          icon={ShieldCheckIcon}
          title={formatStatus(item.action)}
          description={[item.actorName, showDate(item.createdAt)]
            .filter(Boolean)
            .join(' · ')}
        >
          {item.previousState || item.newState ? (
            <AppText variant="label" color="primary">
              {[item.previousState, item.newState]
                .filter(Boolean)
                .map(value => formatStatus(value!))
                .join(' → ')}
            </AppText>
          ) : null}
          {item.note ? <AppText variant="meta">{item.note}</AppText> : null}
        </AdminTile>
      ))}
    </View>
  );
}

export const decisionChanged = (error: unknown) =>
  error instanceof ApiError && error.status === 409;

export function DecisionRecoveryActions({
  online,
  reloading,
  reload,
  cancel,
}: {
  online: boolean;
  reloading?: boolean;
  reload: () => void;
  cancel: () => void;
}) {
  return (
    <>
      <Button
        label="Reload record"
        disabled={!online}
        loading={reloading}
        onPress={reload}
      />
      <Button label="Cancel decision" variant="ghost" onPress={cancel} />
    </>
  );
}

export function DecisionForm({
  label,
  onSave,
  operation,
  onCancel,
  online,
  danger = false,
  reload,
  reloading,
  stale = false,
  recoveryInFooter = false,
  recoveryMessage = 'Reload this record to see its current status before trying again.',
  children,
}: React.PropsWithChildren<{
  label: string;
  onSave: (note: string) => void;
  operation: ReturnType<typeof useOperation>;
  onCancel: () => void;
  online: boolean;
  danger?: boolean;
  reload: () => void;
  reloading?: boolean;
  stale?: boolean;
  recoveryInFooter?: boolean;
  recoveryMessage?: string;
}>) {
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const resultError = operation.error;
  const { space } = useAppTheme();
  if (stale || decisionChanged(resultError))
    return (
      <View style={{ gap: space[16] }}>
        <AdminGraphic icon={RotateCcwIcon} tone="warning" />
        <AdminHeading title="Decision changed" description={recoveryMessage} />
        <TextField
          label="Unsaved decision note"
          multiline
          editable={false}
          value={note}
          style={styles.note}
        />
        {!recoveryInFooter ? (
          <DecisionRecoveryActions
            online={online}
            reloading={reloading}
            reload={reload}
            cancel={onCancel}
          />
        ) : null}
      </View>
    );
  return (
    <Card>
      <SectionHeader title={label} />
      {children}
      <TextField
        label="Decision note"
        multiline
        maxLength={1000}
        style={styles.note}
        value={note}
        editable={!operation.busy}
        error={fieldError}
        onChangeText={value => {
          setNote(value);
          setFieldError(undefined);
        }}
      />
      {resultError ? (
        <AppText color="danger" accessibilityRole="alert">
          {operationError(resultError)}
        </AppText>
      ) : null}
      <Button
        label={label}
        loading={operation.busy}
        disabled={!online}
        variant={danger ? 'destructive' : 'primary'}
        onPress={() => {
          const parsed = decisionNote.safeParse(note);
          if (!parsed.success) setFieldError(parsed.error.issues[0]?.message);
          else onSave(parsed.data);
        }}
      />
      <Button
        label="Cancel decision"
        variant="ghost"
        disabled={operation.busy}
        onPress={onCancel}
      />
    </Card>
  );
}

export function changesFor(
  kind: ReportKind | RecordKind,
  current: ModerationState,
): ModerationState[] {
  if (kind === 'MESSAGE' || current === 'REMOVED') return [];
  if (kind === 'ACCOUNT')
    return current === 'BLOCKED' ? ['ACTIVE'] : ['BLOCKED'];
  if (kind === 'REVIEW')
    return current === 'HIDDEN'
      ? ['VISIBLE', 'REMOVED']
      : ['HIDDEN', 'REMOVED'];
  if (kind === 'PRODUCT')
    return current === 'HIDDEN' ? ['ACTIVE', 'REMOVED'] : ['HIDDEN', 'REMOVED'];
  return current === 'DISABLED' ? ['ACTIVE'] : ['DISABLED'];
}

const styles = StyleSheet.create({
  note: { minHeight: 100, textAlignVertical: 'top' },
});
