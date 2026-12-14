import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, test } from 'node:test';
import { randomUUID, createHash } from 'node:crypto';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { databaseFixture } from './database/fixture';
import { fixture } from './helpers';
import { createApp } from '../src/app';
import { createAuthService } from '../src/modules/auth/service';
import { authRoutes } from '../src/modules/auth/routes';
import {
  adminProvisionInput,
  provisionAdmin,
} from '../src/modules/auth/provision';

const fixturePassword = 'disposable test password';
const jwtKey = 'ab'.repeat(32);
const registration = (overrides = {}) => ({
  name: 'Fixture Customer',
  email: ' Customer@Example.Test ',
  role: 'CUSTOMER',
  audience: 'CUSTOMER',
  password: fixturePassword,
  ...overrides,
});
const refreshBody = (
  session: { refreshToken: string; installationId: string },
  audience = 'CUSTOMER',
) => ({
  refreshToken: session.refreshToken,
  installationId: session.installationId,
  audience,
});

describe(
  'P05 authentication on an isolated MongoDB replica set',
  { timeout: 180000 },
  () => {
    let db: Awaited<ReturnType<typeof databaseFixture>>;
    before(async () => {
      db = await databaseFixture();
    });
    beforeEach(async () => {
      await db.clear();
    });
    after(async () => {
      await db?.close();
    });

    function api(ttls = {}) {
      const { config, logger } = fixture();
      const env = { ...config, AUTH_JWT_SECRET: jwtKey, ...ttls };
      const app = createApp(
        env,
        {
          logger,
          isDraining: () => false,
          databaseStatus: async () => ({ connected: true, transactions: true }),
        },
        authRoutes(createAuthService(db.connection, db.models, env), logger),
      );
      return request(app);
    }
    const post = (client: ReturnType<typeof api>, path: string, body: object) =>
      client.post('/api/v1/auth/' + path).send(body);
    async function register(client: ReturnType<typeof api>, overrides = {}) {
      return (
        await post(client, 'register', registration(overrides)).expect(201)
      ).body.data;
    }
    const me = (client: ReturnType<typeof api>, token: string) =>
      client.get('/api/v1/me').set('Authorization', 'Bearer ' + token);

    test('public registration permits only matching Customer and Owner roles and rejects privilege fields', async () => {
      const client = api();
      for (const role of ['ADMIN', 'MANAGER'])
        await post(
          client,
          'register',
          registration({ role, audience: 'COMPANY' }),
        ).expect(400);
      await post(client, 'register', registration({ status: 'ACTIVE' })).expect(
        400,
      );
      await post(client, 'register', registration({ role: 'OWNER' })).expect(
        403,
      );
      assert.equal(await db.models.accounts.countDocuments(), 0);
      const owner = await register(client, {
        role: 'OWNER',
        audience: 'COMPANY',
      });
      assert.equal(owner.account.role, 'OWNER');
      const patch = await client
        .patch('/api/v1/me')
        .set('Authorization', 'Bearer ' + owner.accessToken)
        .send({ role: 'ADMIN' })
        .expect(400);
      assert.equal(patch.body.error.code, 'VALIDATION_ERROR');
      assert.equal(
        (await me(client, owner.accessToken).expect(200)).body.data.role,
        'OWNER',
      );
    });

    test('duplicate normalized emails under racing registrations create just one account and session', async () => {
      const client = api();
      const rounds = await Promise.all([
        post(client, 'register', registration()),
        post(
          client,
          'register',
          registration({ email: 'customer@example.test' }),
        ),
      ]);
      assert.deepEqual(rounds.map(row => row.status).sort(), [201, 409]);
      const [record] = await db.models.accounts
        .find()
        .select('+credentialHash');
      assert.equal(record?.normalizedEmail, 'customer@example.test');
      assert.ok(record?.credentialHash.startsWith('scrypt-v1$'));
      assert.equal(await db.models.authSessions.countDocuments(), 1);
    });

    test('login validates credentials and audience, profile reads and updates only the authenticated account', async () => {
      const client = api();
      const first = await register(client);
      const second = await register(client, { email: 'second@example.test' });
      const input = {
        email: ' CUSTOMER@example.test ',
        password: fixturePassword,
        audience: 'CUSTOMER',
      };
      const invalid = await post(client, 'login', {
        ...input,
        password: 'wrong',
      }).expect(401);
      const unknown = await post(client, 'login', {
        ...input,
        email: 'nobody@example.test',
      }).expect(401);
      assert.equal(invalid.body.error.code, 'INVALID_CREDENTIALS');
      assert.deepEqual(invalid.body.error, unknown.body.error);
      await post(client, 'login', { ...input, audience: 'COMPANY' }).expect(
        403,
      );
      const login = (await post(client, 'login', input).expect(200)).body.data;
      const before = await me(client, login.accessToken).expect(200);
      assert.equal(before.body.data.id, first.account.id);
      assert.deepEqual(Object.keys(before.body.data).sort(), [
        'createdAt',
        'email',
        'id',
        'name',
        'role',
      ]);
      const changed = await client
        .patch('/api/v1/me')
        .set('Authorization', 'Bearer ' + login.accessToken)
        .send({ name: ' Updated name ' })
        .expect(200);
      assert.equal(changed.body.data.name, 'Updated name');
      assert.equal(
        (await me(client, second.accessToken)).body.data.name,
        'Fixture Customer',
      );
    });

    test('refresh binds installation and audience, hashes tokens, rotates once and revokes family on replay', async () => {
      const client = api();
      const session = await register(client);
      const persisted = await db.models.authSessions
        .findOne()
        .select('+tokenHash');
      assert.equal(
        persisted?.tokenHash,
        createHash('sha256').update(session.refreshToken).digest('hex'),
      );
      await post(client, 'refresh', {
        ...refreshBody(session),
        installationId: randomUUID(),
      }).expect(401);
      await post(client, 'refresh', refreshBody(session, 'COMPANY')).expect(
        403,
      );
      const next = (
        await post(client, 'refresh', refreshBody(session)).expect(200)
      ).body.data;
      assert.notEqual(next.refreshToken, session.refreshToken);
      assert.equal(next.refreshExpiresAt, session.refreshExpiresAt);
      const replay = await post(client, 'refresh', refreshBody(session)).expect(
        401,
      );
      assert.equal(replay.body.error.code, 'REFRESH_REPLAY');
      await post(client, 'refresh', refreshBody(next)).expect(401);
      await me(client, next.accessToken).expect(401);
      assert.equal(
        await db.models.authSessions.countDocuments({ status: 'ACTIVE' }),
        0,
      );
    });

    test('password change checks the current password and revokes every device on success', async () => {
      const client = api();
      const customer = await register(client);
      const login = { email: customer.account.email, password: fixturePassword, audience: 'CUSTOMER' };
      const other = (await post(client, 'login', login).expect(200)).body.data;
      const owner = await register(client, { email: 'owner@example.test', role: 'OWNER', audience: 'COMPANY' });
      const newPassword = 'updated disposable test password';
      const change = (token: string, currentPassword: string, next = newPassword) =>
        client.put('/api/v1/me/password')
          .set('Authorization', 'Bearer ' + token)
          .send({ currentPassword, newPassword: next });
      await change(owner.accessToken, fixturePassword).expect(403);
      await change(customer.accessToken, fixturePassword, fixturePassword).expect(400);
      const rejected = await change(customer.accessToken, 'wrong').expect(400);
      assert.equal(rejected.body.error.code, 'CURRENT_PASSWORD_INCORRECT');
      await me(client, other.accessToken).expect(200);

      const changed = await Promise.all([
        change(customer.accessToken, fixturePassword),
        change(other.accessToken, fixturePassword),
      ]);
      assert.deepEqual(changed.map(row => row.status).sort(), [204, 401]);
      for (const stale of [customer, other]) {
        await me(client, stale.accessToken).expect(401);
        await post(client, 'refresh', refreshBody(stale)).expect(401);
      }
      await me(client, owner.accessToken).expect(200);
      await post(client, 'login', login).expect(401);
      await post(client, 'login', { ...login, password: newPassword }).expect(200);
      assert.equal(await db.models.authSessions.countDocuments({
        accountId: customer.account.id, status: 'REVOKED',
      }), 2);
    });

    test('two concurrent refreshes never leave two active tokens and reuse revokes the winner', async () => {
      const client = api();
      const original = await register(client);
      const responses = await Promise.all(
        Array.from({ length: 2 }, () =>
          post(client, 'refresh', refreshBody(original)),
        ),
      );
      assert.deepEqual(responses.map(row => row.status).sort(), [200, 401]);
      assert.equal(
        responses.find(row => row.status === 401)?.body.error.code,
        'REFRESH_REPLAY',
      );
      const winning = responses.find(row => row.status === 200)?.body.data;
      await me(client, winning.accessToken).expect(401);
      assert.equal(
        await db.models.authSessions.countDocuments({ status: 'ACTIVE' }),
        0,
      );
    });

    test('logout is idempotent, works with an earlier generation and ends just that installation family', async () => {
      const client = api();
      const session = await register(client);
      const second = (
        await post(client, 'login', {
          email: session.account.email,
          password: fixturePassword,
          audience: 'CUSTOMER',
        }).expect(200)
      ).body.data;
      const rotated = (
        await post(client, 'refresh', refreshBody(session)).expect(200)
      ).body.data;
      await post(client, 'logout', refreshBody(session)).expect(204);
      await post(client, 'logout', refreshBody(session)).expect(204);
      await me(client, rotated.accessToken).expect(401);
      await me(client, second.accessToken).expect(200);
    });

    test('blocked accounts cannot log in, use an access token or refresh', async () => {
      const client = api();
      const session = await register(client);
      const account = await db.models.accounts.findById(session.account.id);
      account!.status = 'BLOCKED';
      await account!.save();
      assert.equal(
        (await me(client, session.accessToken).expect(403)).body.error.code,
        'ACCOUNT_BLOCKED',
      );
      await post(client, 'login', {
        email: session.account.email,
        password: fixturePassword,
        audience: 'CUSTOMER',
      }).expect(403);
      await post(client, 'refresh', refreshBody(session)).expect(403);
      assert.equal(
        await db.models.authSessions.countDocuments({ status: 'ACTIVE' }),
        0,
      );
      account!.status = 'ACTIVE';
      await account!.save();
      const old = await post(client, 'login', {
        email: session.account.email,
        password: fixturePassword,
        audience: 'CUSTOMER',
      }).expect(200);
      account!.status = 'BLOCKED';
      await account!.save();
      account!.status = 'ACTIVE';
      await account!.save();
      // Even a session that was never presented during the block stays invalid.
      await me(client, old.body.data.accessToken).expect(401);
      await post(client, 'refresh', refreshBody(old.body.data)).expect(401);
    });

    test('expired signed access, invalid audience JWT and expired refresh are rejected before TTL cleanup', async () => {
      const client = api({ AUTH_REFRESH_TTL_SECONDS: 1 });
      const session = await register(client);
      const claims = jwt.decode(session.accessToken) as jwt.JwtPayload;
      const expired = jwt.sign(
        {
          sub: claims.sub,
          sid: claims.sid,
          exp: Math.floor(Date.now() / 1000) - 1,
        },
        Buffer.from(jwtKey, 'hex'),
        {
          issuer: 'servoryx-api',
          audience: 'servoryx-mobile',
          algorithm: 'HS256',
        },
      );
      assert.equal(
        (await me(client, expired).expect(401)).body.error.code,
        'ACCESS_EXPIRED',
      );
      const wrongAudience = jwt.sign(
        { sub: claims.sub, sid: claims.sid },
        Buffer.from(jwtKey, 'hex'),
        {
          issuer: 'servoryx-api',
          audience: 'other-app',
          algorithm: 'HS256',
          expiresIn: 60,
        },
      );
      await me(client, wrongAudience).expect(401);
      await new Promise(resolve => setTimeout(resolve, 1050));
      await post(client, 'refresh', refreshBody(session)).expect(401);
      assert.equal(await db.models.authSessions.countDocuments(), 1);
    });

    test('controlled provisioning creates one audited Admin and never promotes a registered account', async () => {
      const client = api();
      await register(client);
      const env = adminProvisionInput.parse({
        ADMIN_PROVISION: 'CREATE',
        ADMIN_NAME: 'Fixture Admin',
        ADMIN_EMAIL: 'Admin@Example.Test',
        ADMIN_PASSWORD: fixturePassword,
      });
      await provisionAdmin(db.connection, db.models, env);
      await assert.rejects(
        provisionAdmin(db.connection, db.models, {
          ...env,
          ADMIN_EMAIL: 'customer@example.test',
        }),
      );
      assert.equal(
        await db.models.accounts.countDocuments({ role: 'ADMIN' }),
        1,
      );
      assert.equal(
        await db.models.auditLogs.countDocuments({
          action: 'ADMIN_PROVISIONED',
        }),
        1,
      );
      const admin = (
        await post(client, 'login', {
          email: env.ADMIN_EMAIL,
          password: fixturePassword,
          audience: 'COMPANY',
        }).expect(200)
      ).body.data;
      assert.equal(admin.account.role, 'ADMIN');
    });
  },
);
