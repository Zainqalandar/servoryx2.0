import mongoose, { Types, type Connection } from 'mongoose';
import { toUtcDate } from '../../shared/contracts';
import { AppError } from '../../shared/errors';
import {
  cursorPage,
  encodeCursor,
  type parsePagination,
} from '../../shared/pagination';
import {
  inTransaction,
  type Models,
  type Records,
} from '../../shared/persistence/models';
import { roleAudience, type Audience } from '../auth/contracts';
import type { createAuthService } from '../auth/service';
import {
  notificationRecipients,
  notificationTitle,
  supportedEvents,
} from './recipients';

type Session = Awaited<
  ReturnType<ReturnType<typeof createAuthService>['authenticateSession']>
>;
type Notification = Records['notifications'] & { _id: Types.ObjectId };
const unavailable = () =>
  new AppError(404, 'NOT_FOUND', 'Notification unavailable.');
const position = (row: Notification) => ({
  v: 1 as const,
  createdAt: toUtcDate(row.createdAt),
  id: String(row._id),
});

export function createNotificationService(
  connection: Connection,
  models: Models,
  pushAvailable: boolean,
) {
  const policy = notificationRecipients(models);

  async function authorizedView(row: Notification, detail = false) {
    const event = await models.pendingEvents.findById(row.eventId).lean();
    if (!event || !(row.type in notificationTitle)) return null;
    const destination = await policy.destination(
      event,
      row.recipientId,
      detail,
    );
    if (!destination) return null;
    return {
      id: String(row._id),
      title: notificationTitle[row.type as keyof typeof notificationTitle],
      createdAt: toUtcDate(row.createdAt),
      readAt: row.readAt ? toUtcDate(row.readAt) : null,
      destination,
    };
  }

  async function list(
    accountId: Types.ObjectId,
    input: ReturnType<typeof parsePagination>,
    unread: boolean,
  ) {
    const cursor = input.cursor;
    const createdAt = cursor && new Date(cursor.createdAt);
    const query = models.notifications
      .find({
        recipientId: accountId,
        type: { $in: supportedEvents },
        ...(unread ? { readAt: { $exists: false } } : {}),
        ...(createdAt && cursor
          ? {
              $or: [
                { createdAt: { $lt: createdAt } },
                { createdAt, _id: { $lt: new Types.ObjectId(cursor.id) } },
              ],
            }
          : {}),
      })
      .sort({ createdAt: -1, _id: -1 })
      .limit(501)
      .lean()
      .cursor({ batchSize: 50 });
    const visible = [];
    let scanned = 0;
    let last: Notification | undefined;
    try {
      for await (const row of query) {
        if (scanned === 500 && last) {
          return {
            items: visible.map(item => item.data),
            page: {
              limit: input.limit,
              hasMore: true,
              nextCursor: encodeCursor(position(last)),
            },
          };
        }
        scanned++;
        last = row;
        const data = await authorizedView(row);
        if (data) visible.push({ row, data });
        if (visible.length > input.limit) break;
      }
    } finally {
      await query.close();
    }
    const page = cursorPage(visible, input.limit, item => position(item.row));
    return { page: page.page, items: page.items.map(item => item.data) };
  }

  async function view(accountId: Types.ObjectId, id: string, read: boolean) {
    for (let attempt = 0; attempt < 4; attempt++) {
      const row = await models.notifications.findOne({
        _id: id,
        recipientId: accountId,
      });
      if (!row) throw unavailable();
      const data = await authorizedView(row, true);
      if (!data) throw unavailable();
      if (!read || row.readAt) return data;
      row.readAt = new Date();
      try {
        await row.save();
      } catch (error) {
        if (!(error instanceof mongoose.Error.VersionError)) throw error;
        continue;
      }
      data.readAt = toUtcDate(row.readAt);
      return data;
    }
    throw new AppError(
      409,
      'CONFLICT',
      'The notification changed. Please try again.',
    );
  }

  async function bind(
    auth: Session,
    input: {
      audience: Audience;
      platform: 'ANDROID' | 'IOS';
      pushToken: string;
    } | null,
  ) {
    if (input && input.audience !== roleAudience(auth.account.role))
      throw new AppError(
        403,
        'AUDIENCE_MISMATCH',
        'Use the app for your account type.',
      );
    if (input && !pushAvailable)
      throw new AppError(
        503,
        'NOT_READY',
        'Device alerts are unavailable on this server.',
      );
    const key = {
      installationId: auth.installationId,
      audience: roleAudience(auth.account.role),
    };
    await inTransaction(connection, async session => {
      const active = await models.authSessions
        .findOne({
          _id: auth.sessionId,
          accountId: auth.account._id,
          authVersion: auth.account.authVersion,
          status: 'ACTIVE',
          expiresAt: { $gt: new Date() },
        })
        .session(session);
      if (!active)
        throw new AppError(401, 'SESSION_INVALID', 'Sign in to continue.');
      active.deviceRevision = (active.deviceRevision ?? 0) + 1;
      await active.save({ session, timestamps: false });
      const previous = await models.deviceRegistrations
        .findOne(key)
        .select('+pushToken')
        .session(session);
      if (!input) {
        if (
          previous &&
          previous.sessionId.equals(active._id) &&
          !previous.revokedAt
        ) {
          previous.revokedAt = new Date();
          await previous.save({ session });
        }
        return;
      }
      if (
        previous &&
        !previous.accountId.equals(auth.account._id) &&
        previous.pushToken !== input.pushToken &&
        !previous.revokedAt &&
        (await models.authSessions
          .exists({
            _id: previous.sessionId,
            status: 'ACTIVE',
            expiresAt: { $gt: new Date() },
          })
          .session(session))
      )
        throw new AppError(
          409,
          'CONFLICT',
          'This device is already registered.',
        );
      const row = previous ?? new models.deviceRegistrations(key);
      row.set({
        accountId: auth.account._id,
        sessionId: active._id,
        platform: input.platform,
        pushToken: input.pushToken,
        lastSeenAt: new Date(),
        revokedAt: undefined,
      });
      await row.save({ session });
    });
  }
  return { list, view, bind };
}
