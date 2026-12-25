import { io } from 'socket.io-client';
import { z } from 'zod';
import { publicConfig } from '../../config/publicConfig';
import { ApiError } from '../../services/http';
import { realtimeAccess } from '../../services/session';
import {
  receiptEvent,
  savedMessage,
  type Message,
  type ReceiptEvent,
} from './inquiryApi';

const ack = z.discriminatedUnion('ok', [
  z.object({ ok: z.literal(true) }),
  z.object({ ok: z.literal(false), code: z.string() }),
]);
const accessChange = z.object({ inquiryId: z.string() });
const recoverSession = new Set([
  'ACCESS_EXPIRED',
  'SESSION_INVALID',
  'ACCOUNT_BLOCKED',
]);

export function openInquiryConnection(
  inquiryId: string | null,
  events: {
    joined: () => void;
    changed?: () => void;
    receiptChanged?: (event?: ReceiptEvent) => void;
    message: (message: Message) => void;
    denied: () => void;
  },
) {
  if (publicConfig.error) return () => undefined;
  const socket = io(publicConfig.apiOrigin, {
    path: '/socket.io',
    transports: ['websocket'],
    autoConnect: false,
    reconnection: false,
    forceNew: true,
    timeout: 6000,
  });
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  let delay = 500;
  let usedToken: string | undefined;
  let rejected: string | undefined;

  function schedule() {
    if (controller.signal.aborted || timer) return;
    timer = setTimeout(() => {
      timer = undefined;
      connect();
    }, delay + Math.round(Math.random() * 250));
    delay = Math.min(delay * 2, 8000);
  }

  async function connect() {
    try {
      const token = await realtimeAccess(controller.signal, rejected);
      if (controller.signal.aborted) return;
      usedToken = token;
      rejected = undefined;
      socket.auth = { token };
      socket.connect();
    } catch (error) {
      if (
        error instanceof ApiError &&
        [
          'CANCELLED',
          'ACCOUNT_BLOCKED',
          'SESSION_INVALID',
          'AUDIENCE_MISMATCH',
          'STORAGE',
        ].includes(error.code)
      )
        return;
      schedule();
    }
  }

  function restart(code?: string) {
    if (code && recoverSession.has(code)) rejected = usedToken;
    usedToken = undefined;
    socket.auth = {};
    socket.disconnect();
    schedule();
  }

  function stop() {
    controller.abort();
    clearTimeout(timer);
    socket.removeAllListeners();
    socket.auth = {};
    usedToken = undefined;
    rejected = undefined;
    socket.disconnect();
  }

  function deny() {
    stop();
    events.denied();
  }

  socket.on('inbox:changed', () => {
    if (inquiryId === null && socket.connected) events.changed?.();
  });
  socket.on('inbox:access-changed', () => {
    if (inquiryId === null && socket.connected) events.denied();
  });
  socket.on('connect', () => {
    if (inquiryId === null) {
      delay = 500;
      events.joined();
      return;
    }
    socket
      .timeout(5000)
      .emit(
        'inquiry:join',
        { inquiryId },
        (error: Error | null, value: unknown) => {
          if (controller.signal.aborted || !socket.connected) return;
          const result = ack.safeParse(value);
          if (error || !result.success) return restart();
          if (!result.data.ok)
            return result.data.code === 'INQUIRY_UNAVAILABLE'
              ? deny()
              : restart(result.data.code);
          delay = 500;
          events.joined();
        },
      );
  });
  socket.on('connect_error', (error: Error & { data?: { code?: string } }) =>
    restart(error.data?.code),
  );
  socket.on('disconnect', schedule);
  socket.on('session:ended', (value: unknown) => {
    const result = z.object({ code: z.string() }).safeParse(value);
    restart(result.success ? result.data.code : undefined);
  });
  socket.on('inquiry:access-changed', (value: unknown) => {
    const result = accessChange.safeParse(value);
    if (result.success && result.data.inquiryId === inquiryId) deny();
  });
  socket.on('receipt:changed', (value: unknown) => {
    if (!inquiryId || !socket.connected) return;
    // A server running the previous contract sends a refresh hint only.
    if (value === undefined) return events.receiptChanged?.();
    const event = receiptEvent.safeParse(value);
    if (event.success) events.receiptChanged?.(event.data);
  });
  socket.on('message:committed', (value: unknown) => {
    const result = savedMessage.safeParse(value);
    if (
      result.success &&
      (inquiryId === null || result.data.inquiryId === inquiryId) &&
      socket.connected
    )
      events.message(result.data);
  });
  connect();
  return stop;
}
