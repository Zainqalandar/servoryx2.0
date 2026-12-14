import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { onSessionEnd } from '../../services/queryClient';
import { inquiryApi, type Message } from './inquiryApi';
import { openInquiryConnection } from './liveConnection';
import { denied, mergeSaved } from './queries';

export function useLiveConversation(
  id: string,
  scope: readonly string[],
  enabled: boolean,
  initialCursor: string | null | undefined,
  refreshHead: () => unknown,
) {
  const client = useQueryClient();
  const scopeSignature = JSON.stringify(scope);
  const key = useMemo(
    () => [...(JSON.parse(scopeSignature) as string[]), 'live', id],
    [scopeSignature, id],
  );
  const cursor = useRef<{ scope: string; value?: string }>({ scope: '' });
  const resume = useRef<() => void>(() => undefined);
  const identity = JSON.stringify(key);
  const [rejected, setRejected] = useState('');
  const lost = rejected === identity;
  const buffer = useQuery<Message[]>({
    queryKey: key,
    enabled: false,
    queryFn: async () => [],
  });

  useEffect(() => {
    if (cursor.current.scope !== identity) cursor.current = { scope: identity };
    if (!cursor.current.value && initialCursor)
      cursor.current.value = initialCursor;
  }, [identity, initialCursor]);

  const merge = useCallback(
    (messages: Message[]) => {
      if (messages.length)
        client.setQueryData<Message[]>(key, previous =>
          mergeSaved([...(previous ?? []), ...messages]),
        );
    },
    [client, key],
  );

  useEffect(
    () => () => {
      client.removeQueries({ queryKey: key, exact: true });
    },
    [client, key],
  );

  useFocusEffect(
    useCallback(() => {
      if (!enabled || lost) return;
      let stop: (() => void) | undefined;
      let active: AbortController | undefined;
      let sessionEnded = false;

      function pause() {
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
              let after = cursor.current.value;
              if (!after) {
                await refreshHead();
                continue;
              }
              while (!signal.aborted) {
                const result = await inquiryApi.catchUp(id, after, signal);
                if (signal.aborted) return;
                merge(result.items);
                if (result.syncCursor) cursor.current.value = result.syncCursor;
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
        stop = openInquiryConnection(id, {
          joined: resume.current,
          message: message => {
            if (!signal.aborted) merge([message]);
          },
          denied: revoke,
        });
        // REST recovery is also available when the websocket transport cannot connect.
        catchUp();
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
    }, [enabled, id, identity, lost, merge, refreshHead]),
  );

  return {
    messages: buffer.data ?? [],
    lost,
    accept: merge,
    resync: () => resume.current(),
  };
}
