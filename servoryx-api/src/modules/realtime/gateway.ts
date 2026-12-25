import type { Server as HttpServer } from 'node:http';
import { Server, type Socket } from 'socket.io';
import type { Logger } from 'pino';
import { z } from 'zod';
import type { Environment } from '../../configs/environment';
import { recordId } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import type { createAuthService } from '../auth/service';
import type { createInquiryService } from '../inquiries/service';
import type { SavedMessageDto } from '../inquiries/dto';
import type { ReceiptChange, ReceiptEvent } from '../inquiries/conversations';

const path = '/socket.io';
const room = (id: string) => 'inquiry:' + id;
const subscription = z.strictObject({ inquiryId: recordId });
const credentials = z.strictObject({
  token: z
    .string()
    .max(2048)
    .regex(/^[A-Za-z0-9_.-]+$/),
});
type SessionCode = 'ACCESS_EXPIRED' | 'SESSION_INVALID' | 'ACCOUNT_BLOCKED';
type Reply =
  | { ok: true }
  | {
      ok: false;
      code:
        | 'INVALID_REQUEST'
        | 'INQUIRY_UNAVAILABLE'
        | 'UNAVAILABLE'
        | SessionCode;
    };
type Ack = (result: Reply) => void;

interface ClientEvents {
  'inquiry:join': (input: unknown, ack: Ack) => void;
  'inquiry:leave': (input: unknown, ack: Ack) => void;
}
interface ServerEvents {
  'inbox:changed': () => void;
  'inbox:access-changed': () => void;
  'message:committed': (message: SavedMessageDto) => void;
  'receipt:changed': (event: ReceiptEvent) => void;
  'inquiry:access-changed': (event: { inquiryId: string }) => void;
  'session:ended': (event: { code: SessionCode }) => void;
}
type Client = Socket<ClientEvents, ServerEvents>;
type Connection = {
  header: string;
  expiresAt: number;
  accountId: string;
  familyId: string;
  epoch: number;
  joining: boolean;
  current?: { id: string; companyId: string; branchId: string; customerId: string };
};
type Auth = Pick<ReturnType<typeof createAuthService>, 'authenticateSession'>;
type Inquiries = Pick<ReturnType<typeof createInquiryService>, 'detail'|'inboxAudience'>;

function sameHostOrigin(
  origin: string,
  host: string | undefined,
  production: boolean,
) {
  try {
    const url = new URL(origin);
    return (
      url.origin === origin &&
      url.host === host &&
      (url.protocol === 'https:' || (!production && url.protocol === 'http:'))
    );
  } catch {
    return false;
  }
}

function sessionCode(error: unknown): SessionCode | undefined {
  if (!(error instanceof AppError)) return undefined;
  if (
    error.code === 'ACCOUNT_BLOCKED' ||
    error.code === 'ACCESS_EXPIRED' ||
    error.code === 'SESSION_INVALID'
  )
    return error.code;
  return undefined;
}

export function createRealtimeGateway(
  config: Pick<Environment, 'CORS_ORIGINS' | 'NODE_ENV'>,
  auth: Auth,
  inquiries: Inquiries,
  logger: Logger,
) {
  let closed = false;
  const io = new Server<ClientEvents, ServerEvents>({
    path,
    transports: ['websocket'],
    serveClient: false,
    maxHttpBufferSize: 4096,
    perMessageDeflate: false,
    connectTimeout: 5000,
    allowRequest(request, callback) {
      const origin = request.headers.origin;
      callback(
        null,
        !closed &&
          (origin === undefined ||
            config.CORS_ORIGINS.includes(origin) ||
            sameHostOrigin(
              origin,
              request.headers.host,
              config.NODE_ENV === 'production',
            )),
      );
    },
  });
  const connections = new WeakMap<Client, Connection>();
  const limitedLog = (event: string) =>
    logger.warn({ event }, 'Live inquiry check failed');

  function leave(socket: Client, state: Connection) {
    state.epoch++;
    if (state.current) {
      void socket.leave(room(state.current.id));
      delete state.current;
    }
  }

  function end(socket: Client, code: SessionCode) {
    socket.emit('session:ended', { code });
    socket.disconnect(true);
  }

  function changed(socket: Client, state: Connection) {
    const id = state.current?.id;
    leave(socket, state);
    if (id) socket.emit('inquiry:access-changed', { inquiryId: id });
  }

  async function authorize(
    socket: Client,
    state: Connection,
    id: string,
    epoch: number,
  ) {
    try {
      const { account } = await auth.authenticateSession(state.header);
      const inquiry = await inquiries.detail(account, id);
      if (!socket.connected || closed || epoch !== state.epoch) return;
      // Authorization queries can outlast the remaining lifetime of the token.
      if (state.expiresAt <= Date.now()) {
        end(socket, 'ACCESS_EXPIRED');
        return;
      }
      return inquiry;
    } catch (error) {
      if (!socket.connected || closed || epoch !== state.epoch) return;
      const code = sessionCode(error);
      if (code) {
        end(socket, code);
        return code;
      }
      if (
        error instanceof AppError &&
        (error.status === 403 || error.status === 404)
      ) {
        if (state.current?.id === id) changed(socket, state);
        return 'INQUIRY_UNAVAILABLE' as const;
      }
      limitedLog('realtime_authorization_unavailable');
      return 'UNAVAILABLE' as const;
    }
  }

  io.use((socket, next) => {
    const parsed = credentials.safeParse(socket.handshake.auth);
    if (!parsed.success || closed) {
      next(
        Object.assign(new Error('Live session unavailable.'), {
          data: { code: 'SESSION_INVALID' },
        }),
      );
      return;
    }
    const header = 'Bearer ' + parsed.data.token;
    // Keep credentials out of the state serialized by room inspection.
    socket.handshake.auth = {};
    void auth
      .authenticateSession(header)
      .then(({ account, expiresAt, familyId }) => {
        if (closed) throw new Error('closed');
        connections.set(socket, {
          header,
          accountId: String(account._id),
          familyId,
          expiresAt,
          epoch: 0,
          joining: false,
        });
        next();
      })
      .catch((error: unknown) => {
        next(
          Object.assign(new Error('Live session unavailable.'), {
            data: { code: sessionCode(error) ?? 'UNAVAILABLE' },
          }),
        );
      });
  });

  io.on('connection', socket => {
    const state = connections.get(socket)!;
    const expiry = setTimeout(
      () => end(socket, 'ACCESS_EXPIRED'),
      Math.max(0, state.expiresAt - Date.now()),
    );
    expiry.unref();
    socket.once('disconnect', () => {
      clearTimeout(expiry);
      leave(socket, state);
      connections.delete(socket);
    });

    let requests = 0;
    let windowStart = Date.now();
    socket.use((packet, next) => {
      if (Date.now() - windowStart >= 60000) {
        windowStart = Date.now();
        requests = 0;
      }
      if (
        ++requests > 60 ||
        !['inquiry:join', 'inquiry:leave'].includes(packet[0])
      ) {
        socket.disconnect(true);
        return;
      }
      next();
    });

    socket.on('inquiry:join', async (input, ack) => {
      if (typeof ack !== 'function') return;
      const parsed = subscription.safeParse(input);
      if (!parsed.success) return ack({ ok: false, code: 'INVALID_REQUEST' });
      if (state.joining) return ack({ ok: false, code: 'UNAVAILABLE' });
      state.joining = true;
      leave(socket, state);
      const { inquiryId } = parsed.data;
      const epoch = state.epoch;
      try {
        const access = await authorize(socket, state, inquiryId, epoch);
        if (!access || typeof access === 'string')
          return ack({ ok: false, code: access ?? 'UNAVAILABLE' });
        await socket.join(room(inquiryId));
        if (!socket.connected || epoch !== state.epoch) {
          await socket.leave(room(inquiryId));
          return ack({ ok: false, code: 'UNAVAILABLE' });
        }
        state.current = {
          id: inquiryId,
          companyId: access.companyId,
          branchId: access.branchId,
          customerId: access.customerId,
        };
        ack({ ok: true });
      } catch {
        limitedLog('realtime_join_failed');
        ack({ ok: false, code: 'UNAVAILABLE' });
      } finally {
        state.joining = false;
      }
    });

    socket.on('inquiry:leave', (input, ack) => {
      if (typeof ack !== 'function') return;
      const parsed = subscription.safeParse(input);
      if (!parsed.success) return ack({ ok: false, code: 'INVALID_REQUEST' });
      if (state.joining || state.current?.id === parsed.data.inquiryId)
        leave(socket, state);
      ack({ ok: true });
    });
  });

  let checking = false;
  const sweep = setInterval(() => {
    if (checking || closed) return;
    checking = true;
    void (async () => {
      for (const socket of io.sockets.sockets.values()) {
        if (closed) break;
        const state = connections.get(socket);
        if (!state) continue;
        if (state.current) {
          await authorize(socket, state, state.current.id, state.epoch);
        } else {
          try {
            await auth.authenticateSession(state.header);
          } catch (error) {
            const code = sessionCode(error);
            if (code && socket.connected) end(socket, code);
          }
        }
      }
    })()
      .catch(() => limitedLog('realtime_sweep_failed'))
      .finally(() => {
        checking = false;
      });
  }, 10000);
  sweep.unref();

  return {
    attach(server: HttpServer) {
      io.attach(server);
    },
    stop() {
      closed = true;
      clearInterval(sweep);
      io.disconnectSockets(true);
      io.engine?.close();
    },
    permissionChanged(accountId: string, companyId: string) {
      for (const socket of io.sockets.sockets.values()) {
        const state = connections.get(socket);
        if (state?.accountId !== accountId) continue;
        socket.emit('inbox:access-changed');
        if (state.current?.companyId === companyId) changed(socket, state);
        else if (state.joining) state.epoch++;
      }
    },
    moderationChanged(accountId: string | null, companyId: string | null) {
      for (const socket of io.sockets.sockets.values()) {
        const state = connections.get(socket);
        if (!state) continue;
        if (accountId && state.accountId === accountId) end(socket, 'ACCOUNT_BLOCKED');
        else if (companyId && state.current?.companyId === companyId) changed(socket, state);
      }
    },
    sessionRevoked(familyId: string) {
      for (const socket of io.sockets.sockets.values())
        if (connections.get(socket)?.familyId === familyId)
          end(socket, 'SESSION_INVALID');
    },
    publishReceipt(receipt: ReceiptChange) {
      for (const socket of io.sockets.sockets.values()) {
        const state = connections.get(socket);
        const thread = state?.current;
        if (
          !state ||
          thread?.branchId !== receipt.branchId ||
          thread.customerId !== receipt.customerId ||
          (state.accountId === receipt.customerId) === receipt.readerIsCustomer
        )
          continue;
        const epoch = state.epoch;
        void authorize(socket, state, receipt.inquiryId, epoch)
          .then(access => {
            if (
              access &&
              typeof access !== 'string' &&
              socket.connected &&
              !closed &&
              state.epoch === epoch &&
              state.expiresAt > Date.now()
            )
              socket.emit('receipt:changed', {
                inquiryId: receipt.inquiryId,
                messageId: receipt.messageId,
                createdAt: receipt.createdAt,
                status: receipt.status,
              });
          })
          .catch(() => limitedLog('receipt_delivery_failed'));
      }
    },
    publish(message: SavedMessageDto) {
      // Inbox sockets also receive incoming messages so the recipient can
      // acknowledge delivery without opening the conversation.
      if (io.sockets.sockets.size)
        void inquiries
          .inboxAudience(message.inquiryId)
          .then((ids) => {
            for (const socket of io.sockets.sockets.values()) {
              const state = connections.get(socket);
              if (!state || state.current || !ids.has(state.accountId))
                continue;
              const epoch = state.epoch;
              void authorize(socket, state, message.inquiryId, epoch)
                .then((access) => {
                  if (
                    access &&
                    typeof access !== 'string' &&
                    !closed &&
                    socket.connected &&
                    epoch === state.epoch &&
                    state.expiresAt > Date.now()
                  ) {
                    socket.emit('inbox:changed');
                    const recipientIsCustomer = state.accountId === access.customerId;
                    if (recipientIsCustomer !== (message.senderSide === 'CUSTOMER'))
                      socket.emit('message:committed', message);
                  }
                })
                .catch(() => limitedLog('inbox_delivery_failed'));
            }
          })
          .catch(() => limitedLog('inbox_audience_failed'));
      for (const socketId of io.sockets.adapter.rooms.get(
        room(message.inquiryId),
      ) ?? []) {
        const socket = io.sockets.sockets.get(socketId);
        const state = socket && connections.get(socket);
        if (!socket || state?.current?.id !== message.inquiryId) continue;
        const epoch = state.epoch;
        void authorize(socket, state, message.inquiryId, epoch)
          .then(access => {
            if (
              access &&
              typeof access !== 'string' &&
              socket.connected &&
              !closed &&
              epoch === state.epoch &&
              state.current?.id === message.inquiryId &&
              state.expiresAt > Date.now()
            ) {
              socket.emit('message:committed', message);
            }
          })
          .catch(() => limitedLog('realtime_delivery_failed'));
      }
    },
  };
}
