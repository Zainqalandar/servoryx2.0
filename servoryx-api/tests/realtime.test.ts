import assert from 'node:assert/strict';
import { randomBytes, randomUUID } from 'node:crypto';
import { after, before, describe, test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import {
  databaseStatusFromHello,
  type Database,
} from '../src/configs/database';
import { hashPassword } from '../src/modules/auth/password';
import type { SavedMessageDto } from '../src/modules/inquiries/dto';
import { startServer } from '../src/runtime';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

type Credentials = {
  accessToken: string;
  refreshToken: string;
  installationId: string;
};
const api = '/api/v1';
const password = randomUUID();
const bearer = (device: Credentials) => ({
  Authorization: 'Bearer ' + device.accessToken,
});

function event<T>(socket: Socket, name: string, timeout = 5000): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(name, receive);
      reject(new Error('Timed out waiting for ' + name));
    }, timeout);
    function receive(payload: T) {
      clearTimeout(timer);
      resolve(payload);
    }
    socket.once(name, receive);
  });
}
const join = (socket: Socket, inquiryId: string) =>
  socket.timeout(4000).emitWithAck('inquiry:join', { inquiryId });

describe('P16 live REST-backed inquiries', () => {
  let db: Awaited<ReturnType<typeof databaseFixture>>;
  let runtime: Awaited<ReturnType<typeof startServer>>;
  let base: string;
  let seed: Awaited<ReturnType<typeof graph>>;
  let owner: Credentials;
  let customer: Credentials;
  let manager: Credentials;
  let outsider: Credentials;
  let admin: Credentials;
  let membershipId: string;
  let conversation: string;
  const sockets: Socket[] = [];
  const { config, logger } = fixture(undefined, {
    PORT: 0,
    RATE_LIMIT_MAX: 1000,
    AUTH_JWT_SECRET: randomBytes(32).toString('hex'),
  });

  before(async () => {
    db = await databaseFixture();
    seed = await graph(db.models);
    const hash = await hashPassword(password);
    for (const actor of [seed.owner, seed.customer, seed.manager, seed.admin]) {
      actor.credentialHash = hash;
      await actor.save();
    }
    const outsiderRow = await db.models.accounts.create({
      name: 'Other fixture customer',
      normalizedEmail: 'p16-other@example.test',
      role: 'CUSTOMER',
      credentialHash: hash,
    });
    const membership = await db.models.companyMemberships.create({
      companyId: seed.company._id,
      accountId: seed.manager._id,
    });
    membershipId = membership.id;
    await db.models.accessGrants.create({
      companyId: seed.company._id,
      membershipId: membership._id,
      scope: 'BRANCH',
      targetId: seed.branch._id,
      actions: ['INQUIRY_READ'],
    });
    const uri = db.replica.getUri(db.connection.name);
    const connection = mongoose.createConnection();
    const database: Database = {
      connection,
      async connect() {
        await connection.openUri(uri, { autoCreate: false, autoIndex: false });
      },
      async status() {
        return databaseStatusFromHello(
          await connection.db!.admin().command({ hello: 1 }),
        );
      },
      async disconnect() {
        await connection.close();
      },
    };
    runtime = await startServer(config, logger, database);
    const address = runtime.server.address();
    assert.ok(address && typeof address === 'object');
    base = 'http://127.0.0.1:' + address.port;
    owner = await login(seed.owner);
    customer = await login(seed.customer);
    manager = await login(seed.manager);
    admin = await login(seed.admin);
    outsider = await login(outsiderRow);
    const opened = await request(base)
      .post(api + '/inquiries')
      .set(bearer(customer))
      .send({
        branchServiceId: seed.offering.id,
        body: 'Synthetic opening',
        requestKey: randomUUID(),
      })
      .expect(201);
    conversation = opened.body.data.inquiry.id as string;
  });

  after(async () => {
    for (const socket of sockets) socket.disconnect();
    try {
      await runtime?.shutdown();
    } finally {
      await db?.close();
    }
  });

  async function login(account: {
    normalizedEmail: string;
    role: string;
  }): Promise<Credentials> {
    const result = await request(base)
      .post(api + '/auth/login')
      .send({
        email: account.normalizedEmail,
        password,
        audience: account.role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
      })
      .expect(200);
    return result.body.data as Credentials;
  }
  function client(token?: string, origin?: string) {
    const socket = io(base, {
      path: '/socket.io',
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      autoConnect: false,
      auth: { token },
      ...(origin ? { extraHeaders: { Origin: origin } } : {}),
    });
    sockets.push(socket);
    return socket;
  }
  async function connect(token: string) {
    const socket = client(token);
    const connected = event(socket, 'connect');
    socket.connect();
    await connected;
    return socket;
  }
  const text = () => ({
    body: 'Synthetic committed reply',
    kind: 'TEXT',
    requestKey: randomUUID(),
  });
  const messagePath = () => api + '/inquiries/' + conversation + '/messages';
  const post = (session: Credentials, payload = text()) =>
    request(base).post(messagePath()).set(bearer(session)).send(payload);
  const history = (session: Credentials, query: Record<string, unknown> = {}) =>
    request(base).get(messagePath()).set(bearer(session)).query(query);

  test('rejects unauthenticated upgrades, disallowed origins and wrong-scope joins', async () => {
    const anonymous = client();
    const failed = event<Error & { data: { code: string } }>(
      anonymous,
      'connect_error',
    );
    anonymous.connect();
    assert.equal((await failed).data.code, 'SESSION_INVALID');
    const noOriginAccess = client(
      customer.accessToken,
      'https://unapproved.example.test',
    );
    const rejected = event(noOriginAccess, 'connect_error');
    noOriginAccess.connect();
    await rejected;
    const sameOrigin = client(customer.accessToken, base);
    const accepted = event(sameOrigin, 'connect');
    sameOrigin.connect();
    await accepted;
    assert.deepEqual(await join(sameOrigin, conversation), { ok: true });
    sameOrigin.disconnect();
    const stranger = await connect(outsider.accessToken);
    const reviewer = await connect(admin.accessToken);
    assert.deepEqual(await join(stranger, conversation), {
      ok: false,
      code: 'INQUIRY_UNAVAILABLE',
    });
    assert.deepEqual(await join(reviewer, conversation), {
      ok: false,
      code: 'INQUIRY_UNAVAILABLE',
    });
    assert.deepEqual(await join(stranger, 'not-an-id'), {
      ok: false,
      code: 'INVALID_REQUEST',
    });
    assert.deepEqual(await join(stranger, randomBytes(12).toString('hex')), {
      ok: false,
      code: 'INQUIRY_UNAVAILABLE',
    });
    stranger.disconnect();
    reviewer.disconnect();
  });

  test('two joined participants receive the saved DTO after commit, and a REST retry does not emit again', async () => {
    const one = await connect(customer.accessToken);
    const two = await connect(owner.accessToken);
    const spectator = await connect(outsider.accessToken);
    const inbox = await connect(customer.accessToken);
    const hints: unknown[] = [];
    const foreignHints: unknown[] = [];
    inbox.on('inbox:changed', (...args: unknown[]) => hints.push(args));
    spectator.on('inbox:changed', (...args: unknown[]) =>
      foreignHints.push(args),
    );
    assert.deepEqual(await join(one, conversation), { ok: true });
    assert.deepEqual(await join(two, conversation), { ok: true });
    const observed: string[] = [];
    one.on('message:committed', (message: SavedMessageDto) =>
      observed.push(message.id),
    );
    const seenByStranger: string[] = [];
    spectator.on('message:committed', (message: SavedMessageDto) =>
      seenByStranger.push(message.id),
    );
    const first = event<SavedMessageDto>(one, 'message:committed');
    const second = event<SavedMessageDto>(two, 'message:committed');
    const payload = text();
    const sent = await post(owner, payload).expect(201);
    const saved = sent.body.data as SavedMessageDto;
    assert.deepEqual(await first, saved);
    assert.deepEqual(await second, saved);
    assert.ok(await db.models.messages.exists({ _id: saved.id }));
    assert.ok(
      await db.models.pendingEvents.exists({
        subjectId: saved.id,
        type: 'MESSAGE_CREATED',
      }),
    );
    assert.deepEqual((await post(owner, payload).expect(200)).body.data, saved);
    await wait(160);
    assert.deepEqual(observed, [saved.id]);
    assert.deepEqual(seenByStranger, []);
    assert.deepEqual(hints, [[]]);
    assert.deepEqual(foreignHints, []);
    const receiptEchoes: unknown[] = [];
    one.on('receipt:changed', (...args: unknown[]) => receiptEchoes.push(args));
    const receipt = event(two, 'receipt:changed');
    const route = api + '/inquiries/' + conversation;
    await request(base)
      .post(route + '/read')
      .set(bearer(customer))
      .send({ messageId: saved.id, status: 'DELIVERED' })
      .expect(200);
    const position = {
      inquiryId: conversation,
      messageId: saved.id,
      createdAt: saved.createdAt,
    };
    assert.deepEqual(await receipt, { ...position, status: 'DELIVERED' });
    const timeline = await request(base)
      .get(route + '/timeline')
      .set(bearer(owner))
      .expect(200);
    assert.equal(timeline.body.data.items[0].receipt, 'DELIVERED');
    const seen = event(two, 'receipt:changed');
    await request(base)
      .post(route + '/read')
      .set(bearer(customer))
      .send({ messageId: saved.id })
      .expect(200);
    assert.deepEqual(await seen, { ...position, status: 'SEEN' });
    assert.deepEqual(receiptEchoes, []);
    inbox.disconnect();
    one.disconnect();
    two.disconnect();
    spectator.disconnect();
  });

  test('revokes an active Manager room and blocks subsequent live and REST reads', async () => {
    const viewer = await connect(manager.accessToken);
    const ownerSocket = await connect(owner.accessToken);
    assert.deepEqual(await join(viewer, conversation), { ok: true });
    assert.deepEqual(await join(ownerSocket, conversation), { ok: true });
    const first = event<SavedMessageDto>(viewer, 'message:committed');
    await post(owner).expect(201);
    await first;
    const changed = event<{ inquiryId: string }>(
      viewer,
      'inquiry:access-changed',
    );
    const roster = api + '/owner/memberships/' + membershipId;
    await request(base).delete(roster).set(bearer(owner)).expect(204);
    assert.deepEqual(await changed, { inquiryId: conversation });
    assert.deepEqual(await join(viewer, conversation), {
      ok: false,
      code: 'INQUIRY_UNAVAILABLE',
    });
    await history(manager).expect(404);
    const leaked: string[] = [];
    viewer.on('message:committed', (message: SavedMessageDto) =>
      leaked.push(message.id),
    );
    const delivery = event(ownerSocket, 'message:committed');
    await post(customer).expect(201);
    await delivery;
    await wait(120);
    assert.deepEqual(leaked, []);
    viewer.disconnect();
    ownerSocket.disconnect();
  });

  test('a rolled-back REST send never reaches an authorized live client', async () => {
    const socket = await connect(customer.accessToken);
    assert.deepEqual(await join(socket, conversation), { ok: true });
    const received: string[] = [];
    socket.on('message:committed', (message: SavedMessageDto) =>
      received.push(message.id),
    );
    const original = await db.models.messages.countDocuments({
      inquiryId: conversation,
    });
    const database = db.connection.db!;
    await database.command({
      collMod: 'pendingEvents',
      validator: { type: 'REVIEW_CREATED' },
    });
    try {
      await post(owner).expect(500);
      assert.equal(
        await db.models.messages.countDocuments({ inquiryId: conversation }),
        original,
      );
      assert.deepEqual(received, []);
    } finally {
      await database.command({ collMod: 'pendingEvents', validator: {} });
      socket.disconnect();
    }
  });

  test('reconnect recovers missed committed messages through strict forward cursors', async () => {
    const socket = await connect(customer.accessToken);
    assert.deepEqual(await join(socket, conversation), { ok: true });
    const checkpoint = (await history(customer).expect(200)).body.data
      .syncCursor as string;
    socket.disconnect();
    const missed = await Promise.all([
      post(owner).expect(201),
      post(customer).expect(201),
    ]);
    const known = new Set(missed.map(result => result.body.data.id as string));
    const renewed = await connect(customer.accessToken);
    assert.deepEqual(await join(renewed, conversation), { ok: true });
    const page1 = (
      await history(customer, { after: checkpoint, limit: 1 }).expect(200)
    ).body.data;
    assert.equal(page1.items.length, 1);
    assert.equal(page1.page.hasMore, true);
    const page2 = (
      await history(customer, {
        after: page1.page.nextCursor,
        limit: 1,
      }).expect(200)
    ).body.data;
    assert.deepEqual(new Set([page1.items[0].id, page2.items[0].id]), known);
    assert.ok(page1.items[0].createdAt < page2.items[0].createdAt);
    assert.equal(page2.page.nextCursor, null);
    assert.equal(
      (await history(customer, { after: page2.syncCursor }).expect(200)).body
        .data.items.length,
      0,
    );
    await history(customer, { after: checkpoint, cursor: checkpoint }).expect(
      400,
    );
    await history(outsider, { after: checkpoint }).expect(404);
    renewed.disconnect();
  });

  test('expires connected credentials and disconnects only the revoked installation', async () => {
    const claims = jwt.decode(owner.accessToken) as {
      sid: string;
      sub: string;
    };
    const iat = Math.floor(Date.now() / 1000);
    const short = jwt.sign(
      { sid: claims.sid, iat, exp: iat + 4 },
      Buffer.from(config.AUTH_JWT_SECRET!, 'hex'),
      {
        algorithm: 'HS256',
        issuer: config.AUTH_JWT_ISSUER,
        audience: config.AUTH_JWT_AUDIENCE,
        subject: claims.sub,
      },
    );
    const shortSocket = await connect(short);
    assert.deepEqual(await join(shortSocket, conversation), { ok: true });
    const ended = event<{ code: string }>(shortSocket, 'session:ended', 6000);
    const disconnected = event(shortSocket, 'disconnect', 6000);
    assert.deepEqual(await ended, { code: 'ACCESS_EXPIRED' });
    await disconnected;

    const first = await connect(owner.accessToken);
    const different = await login(seed.owner);
    const second = await connect(different.accessToken);
    await join(first, conversation);
    await join(second, conversation);
    const signedOut = event(first, 'session:ended');
    await request(base)
      .post(api + '/auth/logout')
      .send({
        refreshToken: owner.refreshToken,
        installationId: owner.installationId,
        audience: 'COMPANY',
      })
      .expect(204);
    assert.deepEqual(await signedOut, { code: 'SESSION_INVALID' });
    assert.equal(second.connected, true);
    owner = different;
    second.disconnect();
  });

  test('rechecks account blocks before delivering to a connected participant', async () => {
    const socket = await connect(customer.accessToken);
    assert.deepEqual(await join(socket, conversation), { ok: true });
    const blocked = event(socket, 'session:ended');
    const leaked: string[] = [];
    socket.on('message:committed', (message: SavedMessageDto) =>
      leaked.push(message.id),
    );
    seed.customer.status = 'BLOCKED';
    await seed.customer.save();
    await post(owner).expect(201);
    assert.deepEqual(await blocked, { code: 'ACCOUNT_BLOCKED' });
    assert.deepEqual(leaked, []);
    await history(customer).expect(403);
  });

  test('drains the shared listener with an open live subscription', async () => {
    const socket = await connect(owner.accessToken);
    assert.deepEqual(await join(socket, conversation), { ok: true });
    const disconnected = event(socket, 'disconnect');
    assert.equal(await runtime.shutdown(), true);
    await disconnected;
    assert.equal(runtime.server.listening, false);
  });
});
