import React, { useCallback, useEffect, useRef } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { discardChatPages } from '../../services/chatPageCache';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useOptionalManagerAccess } from '../manager/ManagerAccessProvider';
import { inquiryApi, type Message } from './inquiryApi';
import { openInquiryConnection } from './liveConnection';

export function updateChats(
  client: QueryClient,
  account: string,
  includeTimeline = false,
) {
  return client.invalidateQueries({
    queryKey: ['inquiries', account],
    predicate: q =>
      q.queryKey.some(
        k =>
          k === 'list' ||
          k === 'badge' ||
          k === 'branches' ||
          k === 'topics' ||
          (includeTimeline && k === 'timeline-head'),
      ),
  });
}

export function useMessageUpdates() {
  const session = useSession(s => s.session);
  const online = useSession(s => s.online);
  const manager = useOptionalManagerAccess();
  const client = useQueryClient();

  const account =
    session.state === 'active' && session.role !== 'ADMIN'
      ? session.accountId
      : '';
  const isManager = session.state === 'active' && session.role === 'MANAGER';
  const scope = manager?.grants.filter(
    g => g.active && g.businessId && g.actions.includes('INQUIRY_READ'),
  );
  const businessId =
    scope?.find(g => g.businessId === manager?.business?.id)?.businessId ??
    scope?.[0]?.businessId ??
    undefined;
  const enabled =
    !!account && online && (!isManager || (!manager?.notice && !!businessId));
  const customer = session.state === 'active' && session.role === 'CUSTOMER';
  const delivered = useRef<{ account: string; latest: Map<string, string> }>({
    account: '',
    latest: new Map(),
  });
  const acknowledge = useCallback(
    async (message: Message, signal: AbortSignal) => {
      if (!account || signal.aborted || customer === (message.senderSide === 'CUSTOMER'))
        return;
      if (delivered.current.account !== account)
        delivered.current = { account, latest: new Map() };
      const { latest } = delivered.current;
      const { inquiryId, id, createdAt } = message;
      const position = createdAt + id;
      if (position <= (latest.get(inquiryId) ?? '')) return;
      latest.delete(inquiryId);
      latest.set(inquiryId, position);
      if (latest.size > 100) {
        const oldest = latest.keys().next().value;
        if (oldest) latest.delete(oldest);
      }
      try {
        await inquiryApi.read(inquiryId, id, signal, 'DELIVERED');
      } catch {
        if (latest.get(inquiryId) === position) latest.delete(inquiryId);
      }
    },
    [account, customer],
  );
  const count = useQuery({
    queryKey: [
      'inquiries',
      account,
      'badge',
      businessId,
      scope?.map(g => g.id),
    ],
    queryFn: async ({ signal }) => {
      const inbox = await inquiryApi.chats(
        { businessId, limit: 20, filter: 'unread' },
        null,
        signal,
      );
      await Promise.all(inbox.items.map(item => acknowledge(item.message, signal)));
      return inbox.unreadMessages;
    },
    enabled,
    refetchInterval: 60000,
  });
  useEffect(() => {
    if (!enabled) return;
    let stop: (() => void) | undefined;
    let delivery: AbortController | undefined;
    let ended = false;
    const pause = () => {
      delivery?.abort();
      delivery = undefined;
      stop?.();
      stop = undefined;
    };
    const refresh = () => {
      if (!ended) updateChats(client, account, true);
    };
    const revoke = () => {
      if (ended) return;
      client.cancelQueries({ queryKey: ['inquiries', account] });
      discardChatPages(['inquiries', account]);
      client.resetQueries({ queryKey: ['inquiries', account] });
      client.invalidateQueries({ queryKey: ['manager', account] });
    };
    const start = () => {
      if (!stop && !ended) {
        const controller = new AbortController();
        delivery = controller;
        stop = openInquiryConnection(null, {
          joined: refresh,
          changed: refresh,
          denied: revoke,
          message: message => {
            void acknowledge(message, controller.signal);
          },
        });
      }
    };
    const unbind = onSessionEnd(() => {
      ended = true;
      pause();
    });
    const listener = AppState.addEventListener('change', s =>
      s === 'active' ? start() : pause(),
    );
    if (
      AppState.currentState !== 'background' &&
      AppState.currentState !== 'inactive'
    )
      start();
    return () => {
      ended = true;
      unbind();
      pause();
      listener.remove();
    };
  }, [account, client, enabled, businessId, acknowledge]);
  return enabled && !count.error ? count.data : undefined;
}
export function MessageBadge({ total }: { total: number | undefined }) {
  const { colors, radius, space } = useAppTheme();
  if (!total) return null;
  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: colors.primary,
          borderRadius: radius.pill,
          paddingHorizontal: space[4],
          right: -space[8],
          top: -space[4],
        },
      ]}
    >
      <AppText
        color="onPrimary"
        variant="label"
        accessibilityLabel={total + ' unread messages'}
      >
        {total > 99 ? '99+' : total}
      </AppText>
    </View>
  );
}
const styles = StyleSheet.create({
  badge: { position: 'absolute', alignItems: 'center' },
});
