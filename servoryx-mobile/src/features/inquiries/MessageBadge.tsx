import React, { useEffect } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import {
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { onSessionEnd } from '../../services/queryClient';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useOptionalManagerAccess } from '../manager/ManagerAccessProvider';
import { inquiryApi } from './inquiryApi';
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
          (includeTimeline && k === 'timeline'),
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
  const count = useQuery({
    queryKey: [
      'inquiries',
      account,
      'badge',
      businessId,
      scope?.map(g => g.id),
    ],
    queryFn: async ({ signal }) =>
      (await inquiryApi.chats({ businessId, limit: 1 }, null, signal))
        .unreadMessages,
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
      client.resetQueries({ queryKey: ['inquiries', account] });
      client.invalidateQueries({ queryKey: ['manager', account] });
    };
    const start = () => {
      if (!stop && !ended)
        stop = openInquiryConnection(null, {
          joined: refresh,
          changed: refresh,
          denied: revoke,
          message: refresh,
        });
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
  }, [account, client, enabled, businessId]);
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
