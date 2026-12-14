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
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { PageFooter, PublicList } from '../discovery/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { useAppTheme } from '../../theme/ThemeProvider';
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
export const showDate = (date: string) => new Date(date).toLocaleString();
export const kindLabel: Record<RecordKind | ReportKind, string> = {
  ACCOUNT: 'Account',
  COMPANY: 'Company',
  BUSINESS: 'Business',
  BRANCH: 'Branch',
  SERVICE: 'Service',
  PORTFOLIO: 'Portfolio post',
  PRODUCT: 'Product',
  CATEGORY: 'Service category',
  REVIEW: 'Review',
  MESSAGE: 'Conversation message',
};
export function StateBadge({ value }: { value: string }) {
  return (
    <StatusBadge
      label={formatStatus(value)}
      tone={
        ['VERIFIED', 'APPROVED', 'RESOLVED', 'ACTIVE', 'VISIBLE'].includes(
          value,
        )
          ? 'success'
          : ['BLOCKED', 'REMOVED', 'REJECTED', 'DISABLED'].includes(value)
          ? 'danger'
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
  inTab = false,
  privateAdmin = true,
}: {
  title: string;
  parts: readonly string[];
  read: (
    cursor: string | null,
    signal: AbortSignal,
  ) => Promise<{ items: T[]; page: { nextCursor: string | null } }>;
  render: (item: T) => React.ReactElement;
  header: React.ReactNode;
  inTab?: boolean;
  privateAdmin?: boolean;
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
    enabled: online && focused && !!account,
  });
  const failed = query.isError && !query.isFetchNextPageError;
  const items =
    online &&
    focused &&
    !failed &&
    (!query.isFetching || query.isFetchedAfterMount)
      ? Array.from(
          new Map(
            query.data?.pages.flatMap(page =>
              page.items.map(item => [item.id, item] as const),
            ),
          ).values(),
        )
      : [];
  return (
    <PublicList
      bottomInset={!inTab}
      header={<View style={{ gap: space[16] }}>{header}</View>}
      items={items}
      identify={item => item.id}
      render={({ item }) => render(item)}
      empty={
        !items.length &&
        query.isSuccess &&
        online &&
        focused &&
        !query.isFetching ? (
          <EmptyState
            title="No records here"
            message="Records that match this selection will appear here."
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
  if (!items.length) return null;
  return (
    <Card>
      <SectionHeader
        title="Decision history"
        description="Most recent decisions first"
      />
      {items.map(item => (
        <View key={item.id} style={styles.audit}>
          <AppText variant="label">{formatStatus(item.action)}</AppText>
          <AppText variant="meta" color="muted">
            {[item.actorName, showDate(item.createdAt)]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          {item.previousState || item.newState ? (
            <AppText>
              {[item.previousState, item.newState]
                .filter(Boolean)
                .map(value => formatStatus(value!))
                .join(' → ')}
            </AppText>
          ) : null}
          {item.note ? <AppText>{item.note}</AppText> : null}
        </View>
      ))}
    </Card>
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
  children,
}: React.PropsWithChildren<{
  label: string;
  onSave: (note: string) => void;
  operation: ReturnType<typeof useOperation>;
  onCancel: () => void;
  online: boolean;
  danger?: boolean;
  reload: () => void;
}>) {
  const [note, setNote] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const resultError = operation.error;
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
      {resultError instanceof ApiError && resultError.status === 409 ? (
        <Button label="Reload record" variant="secondary" onPress={reload} />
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
  if (kind === 'PRODUCT' || kind === 'PORTFOLIO')
    return current === 'HIDDEN' ? ['ACTIVE', 'REMOVED'] : ['HIDDEN', 'REMOVED'];
  return current === 'DISABLED' ? ['ACTIVE'] : ['DISABLED'];
}

const styles = StyleSheet.create({
  note: { minHeight: 100, textAlignVertical: 'top' },
  audit: { gap: 4 },
});
