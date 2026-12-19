import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, StatusBadge } from '../../components/Surfaces';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { PageFooter, PublicList } from '../discovery/parts';
import { Conversation } from '../inquiries/Conversation';
import { ChatHeader, messageTime } from '../inquiries/parts';
import {
  denied,
  inquiryKeys,
  useInquiryAccount,
  useInquiryPages,
} from '../inquiries/queries';
import { notificationApi, notificationKey, type Notice } from './api';
import { disablePush, enablePush, pushState, type PushState } from './push';

function DeviceAlerts({ online }: { online: boolean }) {
  const [state, setState] = useState<PushState>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const operation = useRef<AbortController | null>(null);
  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (operation.current) return;
      pushState()
        .then(value => {
          if (active) setState(value);
        })
        .catch(() => {
          if (active) setFailed(true);
        });
    };
    refresh();
    const listener = AppState.addEventListener('change', value => {
      if (value === 'active') refresh();
    });
    return () => {
      active = false;
      listener.remove();
      operation.current?.abort();
    };
  }, []);

  async function change(enable: boolean) {
    if (operation.current) return;
    const controller = new AbortController();
    operation.current = controller;
    setBusy(true);
    setFailed(false);
    try {
      if (enable) {
        const outcome = await enablePush(controller.signal);
        if (!controller.signal.aborted) setState(outcome);
      } else {
        await disablePush(controller.signal);
        if (!controller.signal.aborted) setState('OFF');
      }
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      operation.current = null;
      if (!controller.signal.aborted) setBusy(false);
    }
  }
  const unavailable = state === 'UNAVAILABLE';
  return (
    <Card>
      <AppText variant="subtitle">Device alerts</AppText>
      <AppText color="muted">
        {unavailable
          ? 'Device alerts aren’t configured for this build. Your history is available here.'
          : state === 'DENIED'
          ? 'Device alerts are off in system settings. Your updates still appear here.'
          : state === 'ON'
          ? 'Device alerts are enabled.'
          : 'Allow push for new replies and account updates.'}
      </AppText>
      {failed ? (
        <AppText color="danger" accessibilityRole="alert">
          Could not update device alerts. Try again.
        </AppText>
      ) : null}
      {state === 'DENIED' ? (
        <Button
          label="Open device settings"
          variant="secondary"
          onPress={() => {
            Linking.openSettings().catch(() => setFailed(true));
          }}
        />
      ) : null}
      {state && !unavailable ? (
        <Button
          label={
            state === 'ON' ? 'Turn off device alerts' : 'Enable device alerts'
          }
          disabled={!online}
          loading={busy}
          onPress={() => {
            change(state !== 'ON');
          }}
        />
      ) : null}
    </Card>
  );
}

export function NotificationsScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'Notifications'>) {
  const accountId = useInquiryAccount();
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const client = useQueryClient();
  const [unread, setUnread] = useState(false);
  const [failure, setFailure] = useState<'denied' | 'retry'>();
  const [opening, setOpening] = useState<string>();
  const [retryId, setRetryId] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const page = useInquiryPages(
    [...notificationKey(accountId), unread],
    (cursor, signal) => notificationApi.list(cursor, unread, signal),
    !!accountId,
  );
  const { refetch } = page;

  useFocusEffect(
    useCallback(() => {
      if (online) refetch();
      return () => request.current?.abort();
    }, [online, refetch]),
  );

  const open = useCallback(
    async (id: string) => {
      if (request.current) return;
      const controller = new AbortController();
      request.current = controller;
      setOpening(id);
      setFailure(undefined);
      setRetryId(id);
      try {
        const result = await notificationApi.read(id, controller.signal);
        if (controller.signal.aborted) return;
        client.invalidateQueries({ queryKey: notificationKey(accountId) });
        navigation.navigate('NotificationDetail', {
          notificationId: result.id,
        });
      } catch (error) {
        if (!controller.signal.aborted) {
          setFailure(denied(error) ? 'denied' : 'retry');
          if (denied(error))
            client.invalidateQueries({ queryKey: notificationKey(accountId) });
        }
      } finally {
        request.current = null;
        setOpening(undefined);
      }
    },
    [accountId, client, navigation],
  );
  const initial = route.params?.notificationId;
  useEffect(() => {
    if (!initial || !online) return;
    navigation.setParams({ notificationId: undefined });
    open(initial);
  }, [initial, navigation, online, open]);

  const items = Array.from(
    new Map(
      page.data?.pages.flatMap(value => value.items).map(row => [row.id, row]),
    ).values(),
  );
  return (
    <PublicList
      bottomInset
      items={items}
      identify={row => row.id}
      refreshing={page.isRefetching && !page.isFetchingNextPage}
      onRefresh={
        online
          ? () => {
              refetch();
            }
          : undefined
      }
      header={
        <View style={{ gap: space[12] }}>
          <ChatHeader title="Notifications" onBack={navigation.goBack} />
          {!online ? <OfflineBanner /> : null}
          <DeviceAlerts online={online} />
          <Button
            label={unread ? 'Show all notifications' : 'Show unread only'}
            variant="secondary"
            onPress={() => setUnread(value => !value)}
          />
          {failure === 'denied' ? (
            <UnavailableState
              title="Update unavailable"
              message="Your access may have changed. Refresh to see the updates you can open."
            />
          ) : null}
          {failure === 'retry' ||
          (page.isError && !page.isFetchNextPageError) ? (
            <ErrorState
              title="Could not load notifications"
              message="Check your connection and try again."
              onRetry={() => {
                if (retryId && failure === 'retry') open(retryId);
                else refetch();
              }}
            />
          ) : null}
          {failure === 'denied' ? (
            <Button
              label="Refresh notifications"
              variant="secondary"
              onPress={() => {
                setFailure(undefined);
                refetch();
              }}
            />
          ) : null}
        </View>
      }
      render={({ item }) => (
        <Card>
          <StatusBadge
            label={item.readAt ? 'Read' : 'Unread'}
            tone={item.readAt ? 'neutral' : 'success'}
          />
          <AppText variant="subtitle">{item.title}</AppText>
          <AppText variant="meta" color="muted">
            {messageTime(item.createdAt)}
          </AppText>
          <Button
            label="Open notification"
            accessibilityLabel={'Open ' + item.title}
            variant="secondary"
            disabled={!online || (!!opening && opening !== item.id)}
            loading={opening === item.id}
            onPress={() => {
              open(item.id);
            }}
          />
        </Card>
      )}
      empty={
        online && page.isPending ? (
          <LoadingState label="Loading notifications…" />
        ) : page.isSuccess ? (
          <EmptyState
            title={unread ? 'No unread notifications' : 'No notifications yet'}
            message="New messages and account updates will appear here."
          />
        ) : undefined
      }
      footer={
        <PageFooter
          more={page.hasNextPage}
          pending={page.isFetchingNextPage}
          failed={page.isFetchNextPageError}
          load={() => {
            page.fetchNextPage();
          }}
        />
      }
    />
  );
}

export function NotificationDetail({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'NotificationDetail'>) {
  const account = useInquiryAccount();
  const session = useSession(state => state.session);
  const id = route.params.notificationId;
  const query = useQuery({
    queryKey: [...notificationKey(account), 'detail', id],
    queryFn: ({ signal }) => notificationApi.detail(id, signal),
    refetchOnMount: 'always',
  });
  const pending = query.isPending || !query.isFetchedAfterMount;
  const result: Notice | undefined =
    pending || query.isError ? undefined : query.data;
  const destination = result?.destination;
  if (
    destination?.kind === 'INQUIRY' &&
    session.state === 'active' &&
    session.role !== 'ADMIN'
  )
    return (
      <Conversation
        id={destination.inquiryId}
        back={navigation.goBack}
        access={{
          key: inquiryKeys(account, session.role, 'notification', id),
          role: session.role,
          allows: (_, reply) => !reply || destination.canReply,
        }}
      />
    );
  return (
    <Screen>
      <ChatHeader
        title={result?.title ?? 'Notification'}
        onBack={navigation.goBack}
      />
      {pending ? <LoadingState label="Checking notification access…" /> : null}
      {denied(query.error) ? (
        <UnavailableState
          title="Update unavailable"
          message="Your access may have changed. Return to your notifications."
        />
      ) : query.isError ? (
        <ErrorState
          title="Could not open update"
          message="Try again to check your access."
          onRetry={() => {
            query.refetch();
          }}
        />
      ) : null}
      {result && destination?.kind === 'ACCOUNT' ? (
        <Card>
          <AppText>
            Review your current company assignments in the Company app.
          </AppText>
          <AppText color="muted" variant="meta">
            {messageTime(result.createdAt)}
          </AppText>
        </Card>
      ) : null}
    </Screen>
  );
}
