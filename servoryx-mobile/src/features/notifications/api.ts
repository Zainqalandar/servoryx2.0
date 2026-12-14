import { z } from 'zod';
import { authorized } from '../../services/session';
import { publicConfig } from '../../config/publicConfig';
import { pageSchema, recordId } from '../owner/contracts';

const notification = z.object({
  id: recordId,
  title: z.string().min(1).max(120),
  createdAt: z.iso.datetime({ precision: 3 }),
  readAt: z.iso.datetime({ precision: 3 }).nullable(),
  destination: z.discriminatedUnion('kind', [
    z.object({ kind: z.literal('ACCOUNT') }),
    z.object({
      kind: z.literal('INQUIRY'),
      inquiryId: recordId,
      canReply: z.boolean(),
    }),
  ]),
});
export type Notice = z.infer<typeof notification>;
const page = pageSchema(notification);
const route = (id: string) => '/notifications/' + recordId.parse(id);
const device = '/notification-devices/current';
export const notificationKey = (accountId: string) =>
  ['notifications', accountId] as const;
export const notificationApi = {
  list: (cursor: string | null, unread: boolean, signal: AbortSignal) =>
    authorized(page, {
      url: '/notifications',
      params: { cursor, unread: unread ? 'true' : undefined },
      signal,
    }),
  detail: (id: string, signal: AbortSignal) =>
    authorized(notification, { url: route(id), signal }),
  read: (id: string, signal: AbortSignal) =>
    authorized(notification, {
      url: route(id) + '/read',
      method: 'PATCH',
      signal,
    }),
  register: (
    pushToken: string,
    platform: 'ANDROID' | 'IOS',
    signal: AbortSignal,
  ) =>
    authorized(z.undefined(), {
      url: device,
      method: 'PUT',
      data: { pushToken, platform, audience: publicConfig.audience },
      signal,
    }),
  disable: (signal: AbortSignal) =>
    authorized(z.undefined(), { url: device, method: 'DELETE', signal }),
};
