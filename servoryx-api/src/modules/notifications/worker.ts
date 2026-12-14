import { randomUUID } from 'node:crypto';
import mongoose, {
  type HydratedDocument,
  type Model,
  type Types,
} from 'mongoose';
import type { Logger } from 'pino';
import type { PushProvider } from '../../integrations/push';
import type { Models, Records } from '../../shared/persistence/models';
import { roleAudience } from '../auth/contracts';
import { notificationRecipients, supportedEvents } from './recipients';

type Queue = 'pendingEvents' | 'pushDeliveries';
const maxAttempts = 6;
const leaseLength = 30000;
const duplicate = (error: unknown) =>
  error instanceof mongoose.mongo.MongoServerError && error.code === 11000;

async function claim<K extends Queue>(
  model: Model<Records[K]>,
  filter = {},
): Promise<HydratedDocument<Records[K]> | null> {
  const now = new Date();
  const row = await model
    .findOne({
      ...filter,
      $or: [
        { status: 'PENDING', availableAt: { $lte: now } },
        { status: 'PROCESSING', lockedUntil: { $lte: now } },
      ],
    })
    .sort({ availableAt: 1, _id: 1 });
  if (!row) return null;
  row.status = 'PROCESSING';
  row.lockedBy = randomUUID();
  row.lockedUntil = new Date(now.getTime() + leaseLength);
  row.attempts++;
  try {
    await row.save();
    return row;
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) return null;
    throw error;
  }
}

async function finish<K extends Queue>(
  model: Model<Records[K]>,
  row: HydratedDocument<Records[K]>,
  outcome: 'SENT' | 'SKIPPED' | 'DONE' | 'RETRY',
) {
  const fresh = await model.findOne({
    _id: row._id,
    status: 'PROCESSING',
    lockedBy: row.lockedBy,
    lockedUntil: { $gt: new Date() },
  });
  if (!fresh) return false;
  fresh.lockedBy = undefined;
  fresh.lockedUntil = undefined;
  if (outcome === 'RETRY') {
    fresh.status = fresh.attempts >= maxAttempts ? 'FAILED' : 'PENDING';
    fresh.lastErrorCode = 'DELIVERY_FAILED';
    fresh.availableAt = new Date(
      Date.now() + Math.min(60000, 1000 * 2 ** fresh.attempts),
    );
  } else {
    fresh.status = 'PROCESSED';
    fresh.lastErrorCode = undefined;
    fresh.processedAt = new Date();
    if (outcome !== 'DONE') fresh.set('outcome', outcome);
  }
  try {
    await fresh.save();
    return true;
  } catch (error) {
    if (error instanceof mongoose.Error.VersionError) return false;
    throw error;
  }
}

export function createNotificationWorker(
  models: Models,
  push: PushProvider | null,
  logger: Logger,
) {
  const policy = notificationRecipients(models);
  let timer: ReturnType<typeof setTimeout> | undefined;
  let stopping = false;
  let running: Promise<void> | undefined;

  async function availableDevice(
    deviceId: Types.ObjectId,
    recipientId: Types.ObjectId,
  ) {
    const device = await models.deviceRegistrations
      .findOne({
        _id: deviceId,
        accountId: recipientId,
        revokedAt: { $exists: false },
      })
      .select('+pushToken');
    if (!device) return null;
    const account = await models.accounts.findOne({
      _id: recipientId,
      status: 'ACTIVE',
    });
    if (!account || roleAudience(account.role) !== device.audience) return null;
    const current = await models.authSessions.exists({
      _id: device.sessionId,
      accountId: recipientId,
      installationId: device.installationId,
      authVersion: account.authVersion,
      status: 'ACTIVE',
      expiresAt: { $gt: new Date() },
    });
    return current ? device : null;
  }

  async function history(event: HydratedDocument<Records['pendingEvents']>) {
    async function maintainLease() {
      const now = Date.now();
      if (stopping || !event.lockedUntil || event.lockedUntil.getTime() <= now)
        throw new Error('Lease closed.');
      if (event.lockedUntil.getTime() - now >= 8000) return;
      event.lockedUntil = new Date(now + leaseLength);
      await event.save();
    }

    for await (const accountId of policy.recipients(event)) {
      await maintainLease();
      if (!(await policy.destination(event, accountId))) continue;
      const key = { recipientId: accountId, eventId: event._id };
      let entry = await models.notifications.findOne(key);
      if (!entry) {
        try {
          entry = await models.notifications.create({
            ...key,
            type: event.type,
            targetId: event.subjectId,
            pushStatus: 'SKIPPED',
          });
        } catch (error) {
          if (!duplicate(error)) throw error;
          entry = await models.notifications.findOne(key).orFail();
        }
      }
      if (!push) continue;
      const devices = await models.deviceRegistrations
        .find({
          accountId,
          revokedAt: { $exists: false },
        })
        .select('_id');
      let queued = false;
      for (const device of devices) {
        await maintainLease();
        const delivery = { notificationId: entry._id, deviceId: device._id };
        if (await models.pushDeliveries.exists(delivery)) continue;
        try {
          await models.pushDeliveries.create(delivery);
          queued = true;
        } catch (error) {
          if (!duplicate(error)) throw error;
        }
      }
      if (queued) await updatePushSummary(entry._id);
    }
  }

  async function delivery(job: HydratedDocument<Records['pushDeliveries']>) {
    if (!push) return 'SKIPPED';
    if (stopping || !job.lockedUntil || job.lockedUntil.getTime() <= Date.now())
      return 'RETRY';
    const entry = await models.notifications.findById(job.notificationId);
    if (!entry) return 'SKIPPED';
    const origin = await models.pendingEvents.findById(entry.eventId);
    if (!origin || !(await policy.destination(origin, entry.recipientId)))
      return 'SKIPPED';
    const device = await availableDevice(job.deviceId, entry.recipientId);
    if (!device) return 'SKIPPED';
    if (stopping || job.lockedUntil.getTime() <= Date.now()) return 'RETRY';
    let timeout: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        push({
          token: device.pushToken,
          audience: device.audience,
          notificationId: String(entry._id),
        }),
        new Promise<never>((_, reject) => {
          timeout = setTimeout(() => reject(new Error('Push timeout.')), 8000);
        }),
      ]);
      if (result === 'SENT') return 'SENT';
      device.revokedAt = new Date();
      await device.save().catch(error => {
        if (!(error instanceof mongoose.Error.VersionError)) throw error;
      });
      return 'SKIPPED';
    } finally {
      clearTimeout(timeout);
    }
  }

  async function updatePushSummary(notificationId: Types.ObjectId) {
    const entry = await models.notifications.findById(notificationId);
    if (!entry) return;
    const jobs = await models.pushDeliveries.find({ notificationId }).lean();
    entry.pushAttempts = jobs.reduce((sum, job) => sum + job.attempts, 0);
    if (entry.pushAttempts) entry.lastPushAt = new Date();
    entry.pushStatus = jobs.some(
      job => job.status === 'PENDING' || job.status === 'PROCESSING',
    )
      ? 'PENDING'
      : jobs.some(job => job.outcome === 'SENT')
      ? 'SENT'
      : jobs.some(job => job.status === 'FAILED')
      ? 'FAILED'
      : 'SKIPPED';
    await entry.save().catch(error => {
      if (!(error instanceof mongoose.Error.VersionError)) throw error;
    });
  }

  async function runOnce() {
    const event = await claim<'pendingEvents'>(models.pendingEvents, {
      type: { $in: supportedEvents },
    });
    if (event) {
      let result: 'DONE' | 'RETRY' =
        event.attempts > maxAttempts ? 'RETRY' : 'DONE';
      if (result === 'DONE') {
        try {
          await history(event);
        } catch {
          result = 'RETRY';
        }
      }
      await finish<'pendingEvents'>(models.pendingEvents, event, result);
    }
    if (stopping) return;
    const job = await claim<'pushDeliveries'>(models.pushDeliveries);
    if (job) {
      let result: 'SENT' | 'SKIPPED' | 'RETRY' = 'RETRY';
      if (job.attempts <= maxAttempts) {
        try {
          result = await delivery(job);
        } catch {
          // The adapter only reports success after FCM accepts the send.
        }
      }
      if (await finish<'pushDeliveries'>(models.pushDeliveries, job, result))
        await updatePushSummary(job.notificationId);
    }
  }

  function start() {
    if (timer || stopping || running) return;
    timer = setTimeout(() => {
      timer = undefined;
      running = runOnce()
        .catch(() => {
          logger.warn(
            { event: 'notification_worker_failed' },
            'Notification worker could not complete a cycle',
          );
        })
        .finally(() => {
          running = undefined;
          start();
        });
    }, 1000);
    timer.unref();
  }

  return {
    runOnce,
    start,
    async stop() {
      stopping = true;
      clearTimeout(timer);
      await running;
    },
  };
}
