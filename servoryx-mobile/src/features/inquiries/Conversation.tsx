import React, { useCallback, useEffect, useState } from 'react';
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { DropletIcon, RotateCcwIcon } from '../../components/icons';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { MediaRef } from '../media/mediaApi';
import { WriteReviewLink } from '../reviews/ReviewLinks';
import { ConversationComposer } from './ConversationComposer';
import { inquiryApi, type Inquiry, type Message } from './inquiryApi';
import {
  ChatHeader,
  ChatModal,
  ChatPhoto,
  ContextCard,
  MessageBubble,
} from './parts';
import {
  denied,
  mergeSaved,
  useInquiryAccount,
  useInquiryPages,
} from './queries';
import { useLiveConversation } from './useLiveConversation';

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
};

export function Conversation(props: ConversationProps) {
  return (
    <ConversationScope
      key={JSON.stringify([...props.access.key, props.id])}
      {...props}
    />
  );
}

function ConversationScope({ id, back, access }: ConversationProps) {
  const client = useQueryClient();
  const [lost, setLost] = useState(false);
  const onDenied = access.onDenied;
  const retire = useCallback(() => setLost(true), []);
  useEffect(() => {
    if (!lost) return;
    for (const kind of ['detail', 'messages', 'live']) {
      const queryKey = [...access.key, kind, id];
      client.removeQueries({ queryKey, exact: true });
    }
    onDenied?.();
  }, [lost, onDenied, access.key, client, id]);
  return lost ? (
    <Screen>
      <ChatHeader title="Conversation" onBack={back} />
      <UnavailableState
        title="Conversation unavailable"
        message="Return to Inquiries to see the conversations you can access."
      />
    </Screen>
  ) : (
    <ConversationContent
      id={id}
      back={back}
      access={access}
      onAccessLost={retire}
    />
  );
}

function ConversationContent({
  id,
  back,
  access,
  onAccessLost,
}: ConversationProps & { onAccessLost: () => void }) {
  const { colors, space, sizes } = useAppTheme();
  const { height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const client = useQueryClient();
  const account = useInquiryAccount();
  const online = useSession(state => state.online);
  const [photo, setPhoto] = useState<MediaRef>();
  const [context, setContext] = useState(false);
  const detail = useQuery({
    queryKey: [...access.key, 'detail', id],
    queryFn: ({ signal }) => inquiryApi.detail(id, signal),
  });
  const row = detail.data;
  const eligible = !!row && (access.allows?.(row, false) ?? true);
  const history = useInquiryPages(
    [...access.key, 'messages', id],
    (cursor, signal) => inquiryApi.history(id, cursor, signal),
    eligible && !denied(detail.error),
  );
  const readDenied =
    denied(detail.error) || denied(history.error) || (!!row && !eligible);
  const { refetch: refreshDetail } = detail;
  const { refetch: refreshHistory } = history;
  const live = useLiveConversation(
    id,
    access.key,
    eligible && online && !readDenied,
    history.data?.pages[0]?.syncCursor,
    refreshHistory,
  );
  const lost = readDenied || live.lost;
  useFocusEffect(
    useCallback(() => {
      if (eligible && online && !lost) refreshHistory();
    }, [eligible, online, lost, refreshHistory]),
  );

  useEffect(() => {
    if (lost) onAccessLost();
  }, [lost, onAccessLost]);

  const items = mergeSaved([
    ...(history.data?.pages.flatMap(page => page.items) ?? []),
    ...live.messages,
  ]);
  const canSend = !!row && (access.allows?.(row, true) ?? true);

  function accept(message: Message) {
    live.accept([message]);
    client.invalidateQueries({ queryKey: [...access.key, 'list'] });
    refreshHistory();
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
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[
        styles.root,
        {
          backgroundColor: colors.canvas,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View
        style={[
          styles.width,
          {
            maxWidth: sizes.content,
            paddingHorizontal: space[16],
            paddingVertical: space[4],
          },
        ]}
      >
        <ChatHeader title="Conversation" onBack={back} />
        <View
          style={[styles.identity, { gap: space[8], paddingTop: space[8] }]}
        >
          {access.role === 'CUSTOMER' ? (
            <View
              style={{
                backgroundColor: colors.primarySoft,
                padding: space[8],
                borderRadius: space[8],
              }}
            >
              <DropletIcon
                size={sizes.icon}
                color={colors.primary}
                accessible={false}
              />
            </View>
          ) : null}
          <View style={styles.identityText}>
            <AppText variant="subtitle">{row.offering.serviceName}</AppText>
            <AppText color="muted" variant="meta">
              {row.offering.companyName} · {row.offering.branchName}
            </AppText>
          </View>
          {access.role === 'CUSTOMER' ? (
            <IconButton
              label="Refresh messages"
              icon={RotateCcwIcon}
              disabled={!online || history.isRefetching}
              onPress={() => {
                refreshDetail();
                refreshHistory();
                live.resync();
              }}
            />
          ) : null}
        </View>
        <View style={styles.actions}>
          <Button
            label="Service details"
            variant="ghost"
            onPress={() => setContext(true)}
          />
          {access.role !== 'CUSTOMER' ? (
            <Button
              label="Refresh messages"
              variant="ghost"
              disabled={!online}
              loading={history.isRefetching}
              onPress={() => {
                refreshDetail();
                refreshHistory();
                live.resync();
              }}
            />
          ) : null}
          {access.role === 'CUSTOMER' ? (
            <WriteReviewLink inquiryId={id} />
          ) : null}
        </View>
      </View>
      <FlatList
        testID="inquiry-messages"
        inverted={items.length > 0}
        data={items}
        keyExtractor={message => message.id}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            mine={item.senderId === account}
            showPhoto={setPhoto}
            inquiryId={id}
            compact={access.role === 'CUSTOMER'}
          />
        )}
        style={[styles.root, styles.width, { maxWidth: sizes.content }]}
        contentContainerStyle={{ gap: space[12], padding: space[16] }}
        ListFooterComponent={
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
        }
        ListHeaderComponent={
          history.error && !history.isFetchNextPageError ? (
            <ErrorState
              title="Could not refresh messages"
              message="Try again to load saved messages."
              onRetry={() => {
                refreshHistory();
              }}
            />
          ) : undefined
        }
        ListEmptyComponent={
          online && history.isPending ? (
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
      <View
        style={[
          styles.dock,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            paddingBottom: Math.max(insets.bottom, space[8]),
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
            paddingHorizontal: space[16],
            paddingVertical: space[8],
          }}
        >
          {canSend ? (
            <ConversationComposer
              inquiry={row}
              company={access.role !== 'CUSTOMER'}
              onAccepted={accept}
              onDenied={access.onDenied}
            />
          ) : (
            <AppText color="muted">
              Your current access allows you to read this conversation.
            </AppText>
          )}
        </ScrollView>
      </View>
      {photo ? (
        <ChatPhoto
          key={photo.assetId}
          photo={photo}
          close={() => setPhoto(undefined)}
        />
      ) : null}
      {context ? (
        <ChatModal title="Service details" close={() => setContext(false)}>
          <ContextCard offering={row.offering} />
        </ChatModal>
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  width: { width: '100%', alignSelf: 'center' },
  dock: { borderTopWidth: 1 },
  actions: { flexDirection: 'row', flexWrap: 'wrap' },
  identity: { flexDirection: 'row', alignItems: 'center' },
  identityText: { flex: 1 },
});
