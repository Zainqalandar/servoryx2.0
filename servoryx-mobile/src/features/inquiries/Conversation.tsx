import React, {
  useCallback,
  useEffect,
  useMemo,
  useState,
  useRef,
} from 'react';
import {
  FlatList,
  AppState,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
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
import {
  discardChatPages,
  readChatPage,
  rememberChatPage,
} from '../../services/chatPageCache';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { MediaRef } from '../media/mediaApi';
import { ChatSheet, type Panel, useChatLinks } from './ChatSheet';
import { BranchHeader, OfferingCard } from './ChatViews';
import { updateChats } from './MessageBadge';
import { ConversationComposer, DiscussionChip } from './ConversationComposer';
import {
  cachedConversationTimeline,
  conversationInbox,
  inquiryApi,
  type Inquiry,
  type Message,
} from './inquiryApi';
import {
  ChatHeader,
  ChatPhoto,
  MessageBubble,
  PendingMessageBubble,
  messageDay,
  type PendingMessage,
} from './parts';
import {
  chatCacheTime,
  chatRetry,
  defaultInboxKey,
  denied,
  mergeSaved,
  syncConversationHead,
  useInquiryAccount,
  useInquiryPages,
} from './queries';
import { useLiveConversation } from './useLiveConversation';
import { useConversationReceipts } from './useConversationReceipts';

export type ConversationAccess = {
  key: readonly string[];
  role: 'CUSTOMER' | 'OWNER' | 'MANAGER';
  businessId?: string;
  allows?: (row: Inquiry, reply: boolean) => boolean;
  onDenied?: () => void;
};

type ConversationProps = {
  id: string;
  back: () => void;
  access: ConversationAccess;
  draft?: React.ReactNode;
};

export function Conversation(props: ConversationProps) {
  return (
    <ConversationScope
      key={JSON.stringify([...props.access.key, props.id])}
      {...props}
    />
  );
}

function ConversationScope({ id, back, access, draft }: ConversationProps) {
  const client = useQueryClient();
  const [lost, setLost] = useState(false);
  const onDenied = access.onDenied;
  const retire = useCallback(() => setLost(true), []);
  useEffect(() => {
    if (!lost) return;
    discardChatPages(access.key);
    client.removeQueries({ queryKey: access.key });
    client.removeQueries({
      queryKey: ['inquiries', access.key[1], 'delivery'],
    });
    onDenied?.();
  }, [lost, onDenied, access.key, client, id]);
  return lost ? (
    <Screen>
      <ChatHeader title="Conversation" onBack={back} />
      <UnavailableState
        title="Conversation unavailable"
        message="Return to Messages to see the conversations you can access."
      />
    </Screen>
  ) : (
    <ConversationContent
      id={id}
      back={back}
      access={access}
      draft={draft}
      onAccessLost={retire}
    />
  );
}

function ConversationContent({
  id,
  back,
  access,
  draft,
  onAccessLost,
}: ConversationProps & { onAccessLost: () => void }) {
  const { colors, space, sizes, radius } = useAppTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const account = useInquiryAccount();
  const online = useSession(state => state.online);
  const [photo, setPhoto] = useState<MediaRef>();
  const [panel, show] = useState<Panel>();
  const [selected, select] = useState<Inquiry>();
  const [dirty, setDirty] = useState(false);
  const [pending, setPending] = useState<PendingMessage>();
  const [pulling, setPulling] = useState(false);
  const customer = access.role === 'CUSTOMER';
  const links = useChatLinks(() => show(undefined));
  const focused = useIsFocused();
  const activeId = selected?.id ?? id;
  const detail = useQuery({
    ...chatRetry,
    queryKey: [...access.key, 'detail', activeId],
    queryFn: ({ signal }) => inquiryApi.detail(activeId, signal),
    initialData: () =>
      readChatPage(
        defaultInboxKey(access.key, access.businessId),
        conversationInbox,
      )?.items.find(entry => entry.inquiry.id === activeId)?.inquiry,
    initialDataUpdatedAt: 0,
    gcTime: chatCacheTime,
  });
  const row = detail.data;
  const eligible = !!row && (access.allows?.(row, false) ?? true);
  const scope = JSON.stringify(access.key);
  const branch = row ? row.branchId + '/' + row.customerId : activeId;
  const timelineKey = useMemo(
    () => [...(JSON.parse(scope) as string[]), 'timeline', branch],
    [scope, branch],
  );
  const history = useInquiryPages(
    timelineKey,
    async (cursor, signal) => {
      const page = {
        ...(await inquiryApi.timeline(activeId, cursor, signal)),
        anchorId: activeId,
      };
      if (!cursor && !signal.aborted) rememberChatPage(timelineKey, page);
      return page;
    },
    eligible && online && !denied(detail.error),
    true,
    row && eligible
      ? () => readChatPage(timelineKey, cachedConversationTimeline)
      : undefined,
  );
  const hasHistory = !!history.data;
  const head = useQuery({
    ...chatRetry,
    // The history request already fetched the head. Reconcile once the
    // socket joins (or via the REST fallback) and on subsequent hints.
    initialData: null,
    staleTime: Infinity,
    queryKey: [...access.key, 'timeline-head', activeId],
    queryFn: ({ signal }) =>
      syncConversationHead(client, timelineKey, activeId, signal),
    enabled:
      hasHistory && focused && online && eligible && !denied(detail.error),
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const readDenied =
    denied(detail.error) ||
    denied(history.error) ||
    denied(head.error) ||
    (!!row && !eligible);
  const { refetch: refreshDetail } = detail;
  const { refetch: refreshHistory } = history;
  const { refetch: refreshHead } = head;
  const refreshSilently = useCallback(
    (afterInFlight = false) => {
      if (!online || !focused) return;
      if (!hasHistory) return refreshHistory({ cancelRefetch: false });
      return refreshHead({ cancelRefetch: afterInFlight });
    },
    [online, focused, hasHistory, refreshHead, refreshHistory],
  );
  const firstPage = history.data?.pages[0];
  const live = useLiveConversation(
    activeId,
    access.key,
    timelineKey,
    eligible && online && hasHistory && !readDenied,
    firstPage?.anchorId === activeId ? firstPage.syncCursor : undefined,
    refreshSilently,
  );
  const lost = readDenied || live.lost;
  useEffect(() => {
    if (lost) onAccessLost();
  }, [lost, onAccessLost]);

  const entries = history.data?.pages.flatMap(page => page.items) ?? [];
  const indexed = new Map(entries.map(e => [e.message.id, e]));
  const items = mergeSaved([...entries.map(e => e.message), ...live.messages]);
  const list = useRef<FlatList<{ message: Message; day?: string }>>(null);
  useEffect(() => {
    if (pending) list.current?.scrollToOffset({ offset: 0, animated: false });
  }, [pending]);
  // Viewability callbacks can keep the same indices after a live prepend.
  // Resolve those indices against the latest timeline, including on foreground.
  const [visible, setVisible] = useState<number[]>([]);
  const viewable = useCallback(
    ({
      viewableItems,
    }: {
      viewableItems: Array<{ index?: number | null }>;
    }) => {
      const next = viewableItems
        .flatMap(v => (typeof v.index !== 'number' ? [] : [v.index]))
        .sort((a, b) => a - b);
      setVisible(prev =>
        prev.length === next.length && prev.every((v, i) => next[i] === v)
          ? prev
          : next,
      );
    },
    [],
  );
  const [foreground, setForeground] = useState(
    AppState.currentState !== 'background' &&
      AppState.currentState !== 'inactive',
  );
  useEffect(() => {
    const change = AppState.addEventListener('change', s =>
      setForeground(s === 'active'),
    );
    return () => change.remove();
  }, []);
  useConversationReceipts(
    items,
    visible,
    customer,
    eligible && online && foreground && focused && !lost,
    !panel && !photo,
    account,
    onAccessLost,
  );
  const refresh = () => {
    live.resync();
    return Promise.all([refreshDetail(), refreshSilently()]);
  };
  async function pullToRefresh() {
    if (!online || pulling) return;
    setPulling(true);
    try {
      await refresh();
    } finally {
      setPulling(false);
    }
  }
  const canSend = !!row && (access.allows?.(row, true) ?? true);
  const timeline = items.map((message, index) => {
    const day = messageDay(message.createdAt);
    const older = items[index + 1];
    return {
      message,
      day: !older || messageDay(older.createdAt) !== day ? day : undefined,
    };
  });

  function accept(message: Message) {
    setPending(undefined);
    live.accept([message]);
    updateChats(client, account, true);
    list.current?.scrollToOffset({ offset: 0, animated: false });
  }
  if (lost) return null;
  if (!row)
    return (
      <Screen>
        <ChatHeader title="Conversation" onBack={back} />
        {!online ? (
          <OfflineBanner />
        ) : detail.isPending ? (
          <LoadingState label="Loading conversation…" />
        ) : null}
        {detail.error ? (
          <ErrorState
            title="Could not load conversation"
            message="Try again to open the saved conversation."
            onRetry={() => {
              refreshDetail();
            }}
          />
        ) : null}
      </Screen>
    );
  const discussion = (
    <DiscussionChip inquiry={row} open={() => show('Switch discussion')} />
  );
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[
        styles.root,
        {
          backgroundColor: colors.chatBackground,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <BranchHeader
        identity={
          entries[0]?.identity ?? {
            ...row.offering,
            customerName: null,
            city: '',
            businessType: null,
            verified: false,
            logo: null,
          }
        }
        customer={customer}
        back={back}
        details={() => show('Chat details')}
      />
      <FlatList
        ref={list}
        onViewableItemsChanged={viewable}
        refreshing={pulling}
        onRefresh={pullToRefresh}
        testID="inquiry-messages"
        inverted={items.length > 0 || !!pending}
        data={timeline}
        keyExtractor={({ message }) => message.id}
        renderItem={({ item, index }) => {
          const e = indexed.get(item.message.id);
          const topic = e?.inquiry ?? row;
          const mine = customer === (item.message.senderSide === 'CUSTOMER');
          const boundary =
            items[index + 1] && items[index + 1]?.inquiryId !== topic.id;
          const byline = e?.staff
            ? e.staff.name +
              ' · ' +
              (e.staff.role === 'OWNER' ? 'Owner' : 'Manager')
            : undefined;
          return (
            <View style={{ gap: space[8] }}>
              {item.day ? (
                <View
                  style={[
                    styles.day,
                    {
                      backgroundColor: colors.primarySoft,
                      borderRadius: radius.pill,
                      paddingHorizontal: space[12],
                      paddingVertical: space[4],
                      marginBottom: space[4],
                    },
                  ]}
                >
                  <AppText
                    variant="label"
                    color="muted"
                    accessibilityRole="header"
                  >
                    {item.day}
                  </AppText>
                </View>
              ) : null}
              {boundary && !e?.first ? (
                <AppText variant="label" color="primary" style={styles.date}>
                  {topic.offering.serviceName}
                </AppText>
              ) : null}
              <MessageBubble
                message={item.message}
                mine={mine}
                receipt={
                  mine ? live.receiptFor(item.message, e?.receipt) : null
                }
                byline={byline}
                service={topic.offering.serviceName}
                showPhoto={setPhoto}
                inquiryId={topic.id}
                contextLabel={
                  topic.offering.serviceName +
                  ' · ' +
                  topic.offering.companyName
                }
              >
                {e?.first ? (
                  <>
                    <OfferingCard
                      offering={topic.offering}
                      image={e.image}
                      open={
                        customer && e.available
                          ? () => links.service(topic)
                          : undefined
                      }
                    />
                    {!e.available ? (
                      <AppText
                        color={mine ? 'onPrimary' : 'muted'}
                        variant="meta"
                      >
                        Service no longer available
                      </AppText>
                    ) : null}
                  </>
                ) : null}
              </MessageBubble>
            </View>
          );
        }}
        style={[styles.root, styles.width, { maxWidth: sizes.content }]}
        contentContainerStyle={[
          items.length ? styles.timeline : undefined,
          {
            gap: space[16],
            paddingHorizontal: space[12],
            paddingVertical: space[16],
          },
        ]}
        ListFooterComponent={
          history.hasNextPage || history.isFetchNextPageError ? (
            <View style={{ gap: space[12] }}>
              {history.isFetchNextPageError ? (
                <ErrorState
                  title="Could not load older messages"
                  message="Your current page is still available."
                  onRetry={() => {
                    history.fetchNextPage();
                  }}
                />
              ) : null}
              {history.hasNextPage && !history.isFetchNextPageError ? (
                <Button
                  label="Load older messages"
                  variant="secondary"
                  loading={history.isFetchingNextPage}
                  disabled={!online}
                  onPress={() => {
                    history.fetchNextPage();
                  }}
                />
              ) : null}
            </View>
          ) : undefined
        }
        ListHeaderComponent={
          pending ? (
            <PendingMessageBubble message={pending} />
          ) : (head.error || history.error) && !history.isFetchNextPageError ? (
            <ErrorState
              title="Could not refresh messages"
              message="Try again to load saved messages."
              onRetry={() => {
                refreshSilently();
              }}
            />
          ) : undefined
        }
        ListEmptyComponent={
          pending ? undefined : online && history.isPending ? (
            <LoadingState label="Loading messages…" />
          ) : history.isSuccess ? (
            <EmptyState
              title="No messages yet"
              message="Saved messages will appear here."
            />
          ) : undefined
        }
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        maintainVisibleContentPosition={{
          minIndexForVisible: 0,
          autoscrollToTopThreshold: 60,
        }}
      />
      {draft ?? (
        <View
          style={[
            styles.dock,
            {
              backgroundColor: colors.surface,
              borderTopColor: colors.border,
              paddingBottom: Math.max(insets.bottom, space[8]) + space[12],
            },
          ]}
        >
          <ScrollView
            keyboardShouldPersistTaps="handled"
            style={[
              styles.width,
              { maxWidth: sizes.content, maxHeight: height * 0.4 },
            ]}
            contentContainerStyle={{
              paddingHorizontal: space[12],
              paddingTop: space[4],
            }}
          >
            {canSend ? (
              <ConversationComposer
                key={row.id}
                discussion={discussion}
                covered={!!photo || !!panel}
                onDirty={setDirty}
                onPending={setPending}
                inquiry={row}
                company={access.role !== 'CUSTOMER'}
                onAccepted={accept}
                onDenied={onAccessLost}
              />
            ) : (
              <>
                {discussion}
                <AppText color="muted">
                  Your current access allows you to read this conversation.
                </AppText>
              </>
            )}
          </ScrollView>
        </View>
      )}
      {photo ? (
        <ChatPhoto
          key={photo.assetId}
          photo={photo}
          close={() => setPhoto(undefined)}
        />
      ) : null}
      {panel ? (
        <ChatSheet
          topic={row}
          scope={access.key}
          panel={panel}
          customer={customer}
          show={show}
          close={() => show(undefined)}
          refresh={refresh}
          showPhoto={setPhoto}
          onLost={onAccessLost}
          locked={dirty || !!draft}
          change={t => {
            if (
              !dirty &&
              !draft &&
              t.customerId === row.customerId &&
              t.branchId === row.branchId
            ) {
              client.setQueryData([...access.key, 'detail', t.id], t);
              select(t);
              show(undefined);
            }
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  width: { width: '100%', alignSelf: 'center' },
  dock: { borderTopWidth: 1 },

  day: { alignSelf: 'center' },
  date: { textAlign: 'center' },
  timeline: { flexGrow: 1, justifyContent: 'flex-start' },
});
