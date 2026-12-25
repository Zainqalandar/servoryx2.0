import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { onSessionEnd } from '../../services/queryClient';
import {
  inquiryApi,
  type Message,
  type MessageReceipt,
  type ReceiptEvent,
} from './inquiryApi';
import { openInquiryConnection } from './liveConnection';
import { chatCacheTime, denied, mergeSaved } from './queries';

type LiveHistory = { messages: Message[]; cursor?: string };

type Positions = Record<
  string,
  Partial<Record<ReceiptEvent['status'], string>>
>;

export function useLiveConversation(
  id: string,
  scope: readonly string[],
  timelineKey: readonly string[],
  enabled: boolean,
  initialCursor: string | null | undefined,
  refreshHead: (afterInFlight?: boolean) => unknown,
) {
  const client = useQueryClient();
  const scopeSignature = JSON.stringify(scope);
  const key = useMemo(
    () => [...(JSON.parse(scopeSignature) as string[]), 'live', id],
    [scopeSignature, id],
  );
  // The branch can contain several inquiries. Retain each high-water mark
  // separately so a delayed REST page or socket packet cannot undo a read.
  const receiptKey = useMemo(() => [...timelineKey, 'receipts'], [timelineKey]);
  const receipts = useQuery<Positions>({
    queryKey: receiptKey,
    enabled: false,
    gcTime: chatCacheTime,
    queryFn: async () => ({}),
  });
  function receiptFor(message: Message, saved?: MessageReceipt | null) {
    const row = receipts.data?.[message.inquiryId];
    if (!row || saved === 'SEEN') return saved;
    const position = message.createdAt + message.id;
    if (row.SEEN && position <= row.SEEN) return 'SEEN';
    if (row.DELIVERED && position <= row.DELIVERED) return 'DELIVERED';
    return saved;
  }
  const resume = useRef<() => void>(() => undefined);
  const identity = JSON.stringify(key);
  const [rejected, setRejected] = useState('');
  const lost = rejected === identity;
  const buffer = useQuery<LiveHistory>({
    queryKey: key,
    enabled: false,
    gcTime: chatCacheTime,
    queryFn: async () => ({ messages: [] }),
  });

  useEffect(() => {
    if (initialCursor)
      client.setQueryData<LiveHistory>(key, previous =>
        previous?.cursor
          ? previous
          : { messages: previous?.messages ?? [], cursor: initialCursor },
      );
  }, [client, key, initialCursor]);

  const merge = useCallback(
    (messages: Message[], cursor?: string | null) => {
      if (messages.length || cursor)
        client.setQueryData<LiveHistory>(key, previous => ({
          messages: mergeSaved([...(previous?.messages ?? []), ...messages]),
          cursor: cursor ?? previous?.cursor,
        }));
    },
    [client, key],
  );

  useFocusEffect(
    useCallback(() => {
      if (!enabled || lost) return;
      let stop: (() => void) | undefined;
      let active: AbortController | undefined;
      let fallback: ReturnType<typeof setTimeout> | undefined;
      let receiptRefresh: ReturnType<typeof setTimeout> | undefined;
      let sessionEnded = false;
      let joinedOnce = false;

      function pause() {
        clearTimeout(fallback);
        clearTimeout(receiptRefresh);
        active?.abort();
        active = undefined;
        stop?.();
        stop = undefined;
        resume.current = () => undefined;
      }
      const unregister = onSessionEnd(() => {
        sessionEnded = true;
        pause();
      });

      function activate() {
        if (active || sessionEnded) return;
        const controller = new AbortController();
        active = controller;
        const { signal } = controller;
        let syncing = false;
        let requested = false;
        function revoke() {
          pause();
          setRejected(identity);
        }
        async function catchUp() {
          requested = true;
          if (syncing || signal.aborted) return;
          syncing = true;
          try {
            while (requested && !signal.aborted) {
              requested = false;
              let after = client.getQueryData<LiveHistory>(key)?.cursor;
              if (!after) {
                continue;
              }
              while (!signal.aborted) {
                const result = await inquiryApi.catchUp(id, after, signal);
                if (signal.aborted) return;
                merge(result.items, result.syncCursor);
                const next: string | null = result.page.nextCursor;
                if (!next || next === after) break;
                after = next;
              }
            }
          } catch (error) {
            if (!signal.aborted && denied(error)) revoke();
          } finally {
            syncing = false;
          }
        }

        resume.current = () => {
          catchUp();
        };
        // Avoid a second simultaneous cursor fetch when the socket connects.
        // Keep REST recovery available if the transport never joins.
        fallback = setTimeout(() => {
          if (signal.aborted) return;
          refreshHead();
          catchUp();
        }, 1500);
        stop = openInquiryConnection(id, {
          joined: () => {
            if (signal.aborted) return;
            clearTimeout(fallback);
            refreshHead(joinedOnce);
            joinedOnce = true;
            catchUp();
          },
          receiptChanged: event => {
            if (signal.aborted) return;
            if (!event) {
              clearTimeout(receiptRefresh);
              receiptRefresh = setTimeout(() => refreshHead(true), 100);
              return;
            }
            const { inquiryId, status, createdAt, messageId } = event;
            const position = createdAt + messageId;
            client.setQueryData<Positions>(receiptKey, previous => {
              const row = previous?.[inquiryId];
              if (position <= (row?.[status] ?? '')) return previous;
              return {
                ...previous,
                [inquiryId]: { ...row, [status]: position },
              };
            });
          },
          message: message => {
            if (!signal.aborted) merge([message]);
          },
          denied: revoke,
        });
      }

      const listener = AppState.addEventListener('change', state => {
        if (state === 'active') activate();
        else pause();
      });
      if (
        AppState.currentState !== 'background' &&
        AppState.currentState !== 'inactive'
      )
        activate();
      return () => {
        listener.remove();
        unregister();
        pause();
      };
    }, [
      client,
      enabled,
      id,
      identity,
      key,
      lost,
      merge,
      receiptKey,
      refreshHead,
    ]),
  );

  return {
    messages: buffer.data?.messages ?? [],
    lost,
    receiptFor,
    accept: merge,
    resync: () => resume.current(),
  };
}
