import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import mongoose from 'mongoose';
import request from 'supertest';
import { demoDatabaseName, seedDemo } from '../scripts/seed-demo';
import { createDatabase } from '../src/configs/database';
import { startServer } from '../src/runtime';
import { createModels } from '../src/shared/persistence/models';
import { databaseFixture } from './database/fixture';
import { fixture } from './helpers';

test(
  'P24 demo seed preserves existing data and supports the handover API journey',
  { timeout: 60_000 },
  async () => {
    const db = await databaseFixture();
    const uri = db.replica.getUri(demoDatabaseName);
    const connection = await mongoose
      .createConnection(uri, {
        autoCreate: false,
        autoIndex: false,
      })
      .asPromise();
    let runtime: Awaited<ReturnType<typeof startServer>> | undefined;
    try {
      const models = createModels(connection);
      const secret = randomUUID();
      await assert.rejects(
        seedDemo(db.connection, db.models, secret),
        /dedicated/,
      );
      const account = await models.accounts.create({
        name: 'Existing unrelated identity',
        normalizedEmail: 'owner-electrical@demo.servoryx.test',
        role: 'CUSTOMER',
        credentialHash: 'isolated collision fixture',
      });
      await assert.rejects(seedDemo(connection, models, secret), {
        code: 11000,
      });
      assert.equal(await models.accounts.countDocuments(), 1);
      assert.equal(await models.companies.countDocuments(), 0);
      assert.equal(
        await connection.db!.collection('demoSeedRuns').countDocuments(),
        0,
      );
      assert.equal(
        (await models.accounts.findById(account._id))?.name,
        account.name,
      );
      // The connection belongs to this test. Moving the collision fixture frees
      // the reserved seed identity while keeping an unrelated row in place.
      account.normalizedEmail = 'existing@example.test';
      await account.save();

      const results = await Promise.all([
        seedDemo(connection, models, secret),
        seedDemo(connection, models, secret),
      ]);
      assert.deepEqual(results.sort(), ['already-present', 'created']);
      assert.equal(await models.accounts.countDocuments(), 8);
      assert.equal(await models.companies.countDocuments(), 3);
      assert.equal(await models.branches.countDocuments(), 4);
      assert.equal(await models.reviews.countDocuments(), 3);
      assert.equal(
        await seedDemo(connection, models, randomUUID()),
        'already-present',
      );

      const { config, logger } = fixture(undefined, {
        HOST: '127.0.0.1',
        PORT: 0,
      });
      runtime = await startServer(config, logger, createDatabase(uri));
      const client = request(runtime.server);
      const api = '/api/v1';
      const demoCompany = await models.companies
        .findOne({ name: 'Demo Harbor Plumbing' })
        .orFail();
      const pending = await models.companies
        .findOne({ verificationStatus: 'PENDING_REVIEW' })
        .orFail();
      const unassigned = await models.branches
        .findOne({ city: 'Islamabad' })
        .orFail();
      const clifton = await models.branches
        .findOne({
          city: 'Karachi',
          cityKey: 'karachi',
          serviceAreaKeys: 'clifton',
        })
        .orFail();
      const result = await client
        .get(`${api}/public/companies/${demoCompany.id}`)
        .expect(200);
      assert.deepEqual(result.body.data.rating, { average: 3, count: 3 });
      await client.get(`${api}/public/companies/${pending.id}`).expect(404);
      const search = await client
        .get(api + '/public/branches')
        .query({
          businessType: 'PLUMBING',
          countryCode: 'PK',
          city: 'Karachi',
          serviceArea: 'Clifton',
        })
        .expect(200);
      assert.ok(
        search.body.data.items.some(
          (row: { id: string }) => row.id === clifton.id,
        ),
      );
      const offerings = await client
        .get(`${api}/public/branches/${clifton.id}/services`)
        .expect(200);
      assert.equal(
        offerings.body.data.items[0].effectivePrice.amount,
        '1250.00',
      );

      const signIn = async (key: string, role: string) => {
        const response = await client
          .post(api + '/auth/login')
          .send({
            email: key + '@demo.servoryx.test',
            audience: role === 'CUSTOMER' ? 'CUSTOMER' : 'COMPANY',
            password: secret,
          })
          .expect(200);
        assert.equal(response.body.data.account.role, role);
        return { Authorization: 'Bearer ' + response.body.data.accessToken };
      };
      const manager = await signIn('manager', 'MANAGER');
      for (const [branch, expected] of [
        [clifton, 200],
        [unassigned, 404],
      ] as const) {
        await client
          .get(
            `${api}/manager/businesses/${branch.businessId}/branches/${branch.id}`,
          )
          .set(manager)
          .expect(expected);
      }
      const admin = await signIn('admin', 'ADMIN');
      const adminQueue = await client
        .get(api + '/admin/verification-submissions')
        .set(admin)
        .expect(200);
      assert.ok(
        adminQueue.body.data.items.some(
          (row: { companyId: string }) => row.companyId === pending.id,
        ),
      );
      await client
        .get(api + '/admin/reports')
        .set(admin)
        .expect(200);

      const customer = await signIn('customer', 'CUSTOMER');
      const owner = await signIn('owner-plumbing', 'OWNER');
      const otherOwner = await signIn('owner-electrical', 'OWNER');
      const submission = {
        branchServiceId: offerings.body.data.items[0].branchServiceId,
        requestKey: randomUUID(),
        body: 'Does the inspection include checking the kitchen pipes?',
      };
      const opened = await client
        .post(api + '/inquiries')
        .set(customer)
        .send(submission)
        .expect(201);
      const inquiry = api + '/inquiries/' + opened.body.data.inquiry.id;
      const replay = await client
        .post(api + '/inquiries')
        .set(customer)
        .send(submission)
        .expect(200);
      assert.equal(replay.body.data.inquiry.id, opened.body.data.inquiry.id);
      await client.get(inquiry).set(otherOwner).expect(404);
      await client
        .post(inquiry + '/messages')
        .set(owner)
        .send({
          kind: 'QUOTATION',
          requestKey: randomUUID(),
          quotation: {
            price: { amount: '1250.00', currencyCode: 'PKR' },
            estimateText: 'Includes a basic visual inspection.',
          },
        })
        .expect(201);
      const history = await client
        .get(inquiry + '/messages')
        .set(customer)
        .expect(200);
      assert.ok(
        history.body.data.items.some(
          (row: { kind: string }) => row.kind === 'QUOTATION',
        ),
      );
      const deadline = Date.now() + 12_000;
      for (;;) {
        const notifications = await client
          .get(api + '/notifications')
          .set(customer)
          .expect(200);
        if (
          notifications.body.data.items.some(
            (row: { title: string; destination: { inquiryId?: string } }) =>
              row.title === 'New reply' &&
              row.destination.inquiryId === opened.body.data.inquiry.id,
          )
        )
          break;
        assert.ok(
          Date.now() < deadline,
          'The company reply did not produce an in-app notification.',
        );
        await delay(250);
      }
      await client
        .post(inquiry + '/review')
        .set(customer)
        .send({
          stars: 5,
          text: 'The example estimate made the service scope clear.',
        })
        .expect(201);
    } finally {
      await runtime?.shutdown();
      await connection.close();
      await db.close();
    }
  },
);
