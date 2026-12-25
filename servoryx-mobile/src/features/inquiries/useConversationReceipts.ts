import { useEffect, useRef } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ApiError } from '../../services/http';
import { inquiryApi, type Message } from './inquiryApi';
import { updateChats } from './MessageBadge';
import { acknowledgeDelivery, denied } from './queries';

function positions(messages: Message[]) {
  const latest = new Map<string, [string, string]>();
  for (const message of messages) {
    if (!latest.has(message.inquiryId))
      latest.set(message.inquiryId, [message.id, message.createdAt]);
  }
  return JSON.stringify([...latest]);
}

function useReceiptPosition(
  key: string,
  active: boolean,
  status: 'DELIVERED' | 'SEEN',
  onDenied: () => void,
  account: string,
) {
  const client = useQueryClient();
  const recorded = useRef(new Map<string, string>());
  useEffect(() => {
    if (!active) return;
    const pending = (
      JSON.parse(key) as [string, [messageId: string, createdAt: string]][]
    )
      .map(([topic, [id, time]]) => ({ topic, id, position: time + id }))
      .filter(row => row.position > (recorded.current.get(row.topic) ?? ''));
    if (!pending.length) return;

    const controller = new AbortController();
    const { signal } = controller;
    let timer: ReturnType<typeof setTimeout>;
    let delay = status === 'DELIVERED' ? 0 : 60;
    async function submit() {
      let changed = false;
      let retry = false;
      let retryAfter = 0;
      for (const { topic, id, position } of pending) {
        if (signal.aborted) break;
        if (position <= (recorded.current.get(topic) ?? '')) continue;
        try {
          if (status === 'DELIVERED')
            await acknowledgeDelivery(client, account, topic, id);
          else await inquiryApi.read(topic, id, signal);
          if (signal.aborted) break;
          recorded.current.set(topic, position);
          changed = true;
        } catch (error) {
          if (signal.aborted) break;
          if (error instanceof ApiError && error.status === 429) {
            retry = true;
            retryAfter = error.retryAfterMs ?? 3000;
            break;
          }
          if (denied(error)) {
            onDenied();
            break;
          }
          if (
            !(error instanceof ApiError) ||
            !error.status ||
            error.status >= 500
          )
            retry = true;
        }
      }
      if (changed && status === 'SEEN') updateChats(client, account);
      if (retry && !signal.aborted) {
        delay = Math.min(Math.max(delay * 2, 2000), 30000);
        timer = setTimeout(submit, Math.max(delay, retryAfter));
      }
    }
    timer = setTimeout(submit, delay);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key, active, status, client, account, onDenied]);
}

export function useConversationReceipts(
  items: Message[],
  visible: number[],
  customer: boolean,
  active: boolean,
  canRead: boolean,
  account: string,
  onDenied: () => void,
) {
  const incoming = (item: Message) =>
    (item.senderSide === 'COMPANY') === customer;
  const seen = visible
    .map(index => items[index])
    .filter((item): item is Message => !!item && incoming(item));
  useReceiptPosition(
    positions(items.filter(incoming)),
    active,
    'DELIVERED',
    onDenied,
    account,
  );
  useReceiptPosition(
    positions(seen),
    active && canRead,
    'SEEN',
    onDenied,
    account,
  );
}
