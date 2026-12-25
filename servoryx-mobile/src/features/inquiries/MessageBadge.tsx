import React, { useCallback, useEffect } from 'react';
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
import { acknowledgeDelivery, chatRetry } from './queries';

type Batch = { account: string; timeline: boolean; cancel: () => void };
const batches = new WeakMap<QueryClient, Batch>();

export function updateChats(
  client: QueryClient,
  account: string,
  includeTimeline = false,
) {
  // One send can trigger a local confirmation, an inbox hint and a read.
  // Use a fixed window so continuous activity cannot postpone updates forever.
  const pending = batches.get(client);
  if (pending?.account === account) {
    pending.timeline ||= includeTimeline;
    return;
  }
  pending?.cancel();
  const batch = { account, timeline: includeTimeline, cancel };
  const unregister = onSessionEnd(cancel);
  const timer = setTimeout(() => {
    cancel();
    client.invalidateQueries(
      {
        queryKey: ['inquiries', account],
        predicate: q =>
          q.queryKey.some(
            k =>
              k === 'list' ||
              k === 'badge' ||
              k === 'branches' ||
              k === 'topics' ||
              (batch.timeline && k === 'timeline-head'),
          ),
      },
      { cancelRefetch: false },
    );
  }, 800);
  function cancel() {
    clearTimeout(timer);
    unregister();
    batches.delete(client);
  }
  batches.set(client, batch);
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
  const acknowledge = useCallback(
    (message: Message) => {
      if (!account || customer === (message.senderSide === 'CUSTOMER')) return;
      acknowledgeDelivery(client, account, message.inquiryId, message.id).catch(
        () => {
          // A later inbox refresh or the open conversation can retry delivery.
        },
      );
    },
    [client, account, customer],
  );
  const count = useQuery({
    ...chatRetry,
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
      if (!signal.aborted && AppState.currentState === 'active')
        inbox.items.forEach(item => acknowledge(item.message));
      return inbox.unreadMessages;
    },
    enabled,
    refetchInterval: 60000,
  });
  useEffect(() => {
    if (!enabled) return;
    let stop: (() => void) | undefined;
    let ended = false;
    const pause = () => {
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
        stop = openInquiryConnection(null, {
          joined: refresh,
          changed: refresh,
          denied: revoke,
          message: acknowledge,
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
