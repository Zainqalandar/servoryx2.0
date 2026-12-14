import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { Router } from 'express';
import request from 'supertest';
import { createAuthService } from '../src/modules/auth/service';
import { authRoutes } from '../src/modules/auth/routes';
import { hashPassword } from '../src/modules/auth/password';
import { createManagerAccessService } from '../src/modules/access/service';
import { createInquiryService } from '../src/modules/inquiries/service';
import { notificationRoutes } from '../src/modules/notifications/routes';
import { createNotificationService } from '../src/modules/notifications/service';
import { createNotificationWorker } from '../src/modules/notifications/worker';
import type { DeviceAlert } from '../src/integrations/push';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

type Session = Awaited<
  ReturnType<ReturnType<typeof createAuthService>['login']>
>;
const root = '/api/v1';
const history = root + '/notifications';
const device = root + '/notification-devices/current';
const body = {
  audience: 'COMPANY',
  platform: 'ANDROID',
  pushToken: 'synthetic-test-token-1',
};
const password = randomUUID();
const headers = (session: Session) => ({
  Authorization: 'Bearer ' + session.accessToken,
});
describe('P17 durable notifications', () => {
  const routes = Router();
  const { config, app, logger } = fixture(routes, { RATE_LIMIT_MAX: 1000 });
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let references: Awaited<ReturnType<typeof graph>>;
  let auth: ReturnType<typeof createAuthService>;
  let inquiries: ReturnType<typeof createInquiryService>;
  let owner: Session;
  let customer: Session;
  let manager: Session;
  let managerMembershipId: string;
  let inquiryId: string;
  const deliveries: DeviceAlert[] = [];
  const read = (session: Session, id: string) =>
    request(app)
      .patch(history + '/' + id + '/read')
      .set(headers(session));

  before(async () => {
    db = await databaseFixture();
    references = await graph(db.models);
    const hash = await hashPassword(password);
    for (const actor of [
      references.customer,
      references.owner,
      references.manager,
    ]) {
      actor.credentialHash = hash;
      await actor.save();
    }
    auth = createAuthService(db.connection, db.models, config);
    routes.use(authRoutes(auth, logger));
    routes.use(
      notificationRoutes(
        createNotificationService(db.connection, db.models, true),
        auth.authenticateSession,
      ),
    );
    inquiries = createInquiryService(db.connection, db.models, {
      attach: async () => {
        throw new Error('Unexpected media');
      },
    });
    owner = await auth.login({
      email: references.owner.normalizedEmail,
      password,
      audience: 'COMPANY',
    });
    customer = await auth.login({
      email: references.customer.normalizedEmail,
      password,
      audience: 'CUSTOMER',
    });
    manager = await auth.login({
      email: references.manager.normalizedEmail,
      password,
      audience: 'COMPANY',
    });
    const membership = await db.models.companyMemberships.create({
      companyId: references.company._id,
      accountId: references.manager._id,
    });
    managerMembershipId = membership.id;
    await db.models.accessGrants.create({
      membershipId: membership._id,
      companyId: references.company._id,
      scope: 'BRANCH',
      targetId: references.branch._id,
      actions: ['INQUIRY_READ'],
    });
  });
  after(async () => db?.close());

  test('reclaims a crashed worker lease, deduplicates history and retries push independently', async () => {
    await request(app).put(device).set(headers(owner)).send(body).expect(204);
    const start = await inquiries.create(references.customer, {
      branchServiceId: references.offering.id,
      requestKey: randomUUID(),
      body: 'Synthetic inquiry',
      attachmentAssetIds: [],
    });
    inquiryId = start.data.inquiry.id;
    const event = await db.models.pendingEvents
      .findOne({ subjectId: inquiryId })
      .orFail();
    const existing = await db.models.notifications.create({
      recipientId: references.owner._id,
      eventId: event._id,
      targetId: event.subjectId,
      type: event.type,
    });
    event.status = 'PROCESSING';
    event.attempts = 1;
    event.lockedBy = randomUUID();
    event.lockedUntil = new Date(Date.now() - 2000);
    await event.save();

    const provider = async (alert: DeviceAlert) => {
      deliveries.push(alert);
      if (deliveries.length === 1) throw new Error('Temporary fixture failure');
      return 'SENT' as const;
    };
    await Promise.all([
      createNotificationWorker(db.models, provider, logger).runOnce(),
      createNotificationWorker(db.models, provider, logger).runOnce(),
    ]);
    const actual = await db.models.pendingEvents.findById(event._id).orFail();
    assert.equal(actual.status, 'PROCESSED');
    assert.equal(actual.attempts, 2);
    assert.equal(
      await db.models.notifications.countDocuments({ eventId: event._id }),
      2,
    );
    const job = await db.models.pushDeliveries
      .findOne({ notificationId: existing._id })
      .orFail();
    assert.equal(job.status, 'PENDING');
    assert.equal(job.attempts, 1);
    job.availableAt = new Date(0);
    await job.save();
    await createNotificationWorker(db.models, provider, logger).runOnce();
    const done = await db.models.pushDeliveries.findById(job._id).orFail();
    assert.equal(done.outcome, 'SENT');
    assert.equal(done.attempts, 2);
    assert.ok(
      deliveries.every(
        alert =>
          JSON.stringify(Object.keys(alert).sort()) ===
          JSON.stringify(['audience', 'notificationId', 'token']),
      ),
    );
    assert.equal(deliveries[0]?.notificationId, existing.id);
    assert.equal(deliveries[1]?.notificationId, existing.id);
  });

  test('limits history to the session recipient and makes notification read idempotent', async () => {
    const result = await request(app)
      .get(history)
      .query({ unread: 'true', limit: 1 })
      .set(headers(owner))
      .expect(200);
    const record = result.body.data.items[0];
    assert.equal(record.destination.inquiryId, inquiryId);
    assert.equal(record.readAt, null);
    assert.equal(JSON.stringify(record).includes('Synthetic inquiry'), false);
    await read(customer, record.id).expect(404);
    const reads = await Promise.all(
      Array.from({ length: 5 }, () => read(owner, record.id).expect(200)),
    );
    assert.equal(new Set(reads.map(result => result.body.data.readAt)).size, 1);
    const list = await request(app)
      .get(history)
      .query({ unread: 'true' })
      .set(headers(owner))
      .expect(200);
    assert.deepEqual(list.body.data.items, []);
  });

  test('checks Manager scope again before history and push and retains generic revoked-access notice', async () => {
    const inbox = await request(app)
      .get(history)
      .set(headers(manager))
      .expect(200);
    const id = inbox.body.data.items[0].id;
    await request(app)
      .put(device)
      .set(headers(manager))
      .send({ ...body, pushToken: 'synthetic-manager-token' })
      .expect(204);
    const managerDevice = await db.models.deviceRegistrations
      .findOne({ accountId: references.manager._id })
      .orFail();
    const staleJob = await db.models.pushDeliveries.create({
      notificationId: id,
      deviceId: managerDevice._id,
    });
    const access = createManagerAccessService(db.connection, db.models);
    await access.revokeMembership(
      references.owner,
      managerMembershipId,
      randomUUID(),
    );
    await read(manager, id).expect(404);
    const sends: DeviceAlert[] = [];
    await createNotificationWorker(
      db.models,
      async alert => {
        sends.push(alert);
        return 'SENT';
      },
      logger,
    ).runOnce();
    assert.deepEqual(sends, []);
    assert.equal(
      (await db.models.pushDeliveries.findById(staleJob._id).orFail()).outcome,
      'SKIPPED',
    );
    const worker = createNotificationWorker(db.models, null, logger);
    const after = await request(app)
      .get(history)
      .set(headers(manager))
      .expect(200);
    assert.deepEqual(
      after.body.data.items.map(
        (row: { destination: { kind: string } }) => row.destination.kind,
      ),
      ['ACCOUNT'],
    );
    await inquiries.send(references.owner, inquiryId, {
      kind: 'TEXT',
      body: 'Fixture reply after revoke',
      requestKey: randomUUID(),
    });
    await worker.runOnce();
    const customerNew = await request(app)
      .get(history)
      .set(headers(customer))
      .expect(200);
    assert.equal(
      customerNew.body.data.items[0].destination.inquiryId,
      inquiryId,
    );
    const still = await request(app)
      .get(history)
      .set(headers(manager))
      .expect(200);
    assert.equal(still.body.data.items.length, 1);
  });

  test('uses accepted invitations and audited grant changes without exposing private enrollment data', async () => {
    const access = createManagerAccessService(db.connection, db.models);
    const grant = {
      scope: 'BRANCH' as const,
      targetId: references.branch._id,
      actions: ['INQUIRY_READ' as const],
    };
    const invite = await access.issue(
      references.owner,
      {
        email: references.manager.normalizedEmail,
        expiresInHours: 1,
        grants: [grant],
      },
      randomUUID(),
    );
    await access.accept(references.manager, invite.inviteToken, randomUUID());
    await access.setGrant(
      references.owner,
      managerMembershipId,
      {
        ...grant,
        actions: ['INQUIRY_READ', 'INQUIRY_REPLY'],
      },
      randomUUID(),
    );
    const worker = createNotificationWorker(db.models, null, logger);
    await worker.runOnce();
    await worker.runOnce();
    const ownerRows = await request(app)
      .get(history)
      .set(headers(owner))
      .expect(200);
    const accepted = ownerRows.body.data.items.find(
      (row: { title: string }) => row.title === 'Company invitation accepted',
    );
    assert.deepEqual(accepted?.destination, { kind: 'ACCOUNT' });
    assert.doesNotMatch(JSON.stringify(accepted), /token|email|membershipId/i);
    const managerRows = await request(app)
      .get(history)
      .set(headers(manager))
      .expect(200);
    assert.equal(
      managerRows.body.data.items[0].title,
      'Company access changed',
    );
    assert.deepEqual(managerRows.body.data.items[0].destination, {
      kind: 'ACCOUNT',
    });
  });

  test('binds devices to audience and session, rotates the binding, and revokes it on logout', async () => {
    await request(app)
      .put(device)
      .set(headers(owner))
      .send({ ...body, audience: 'CUSTOMER' })
      .expect(403);
    await request(app)
      .put(device)
      .set(headers(customer))
      .send({ ...body, audience: 'CUSTOMER', accountId: references.owner.id })
      .expect(400);
    const before = await db.models.deviceRegistrations
      .findOne({ accountId: references.owner._id })
      .orFail();
    const refreshed = await request(app)
      .post(root + '/auth/refresh')
      .send({
        audience: 'COMPANY',
        installationId: owner.installationId,
        refreshToken: owner.refreshToken,
      })
      .expect(200);
    const afterRotate = await db.models.deviceRegistrations
      .findById(before._id)
      .orFail();
    assert.notEqual(String(before.sessionId), String(afterRotate.sessionId));
    assert.equal(afterRotate.revokedAt, undefined);
    await request(app)
      .post(root + '/auth/logout')
      .send({
        audience: 'COMPANY',
        installationId: owner.installationId,
        refreshToken: refreshed.body.data.refreshToken,
      })
      .expect(204);
    const revoked = await db.models.deviceRegistrations
      .findById(before._id)
      .orFail();
    assert.ok(revoked.revokedAt);
    await request(app).get(history).set(headers(owner)).expect(401);
  });
});
