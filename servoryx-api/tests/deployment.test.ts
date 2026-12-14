import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import request from 'supertest';
import { runtimeEnvironment } from '../src/configs/runtime-environment';
import { createDatabase } from '../src/configs/database';
import { startWorker } from '../src/runtime';
import { databaseFixture } from './database/fixture';
import { graph } from './database/records';
import { fixture } from './helpers';

test('mounted production inputs are read without retaining their errors or ambiguous sources', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'servoryx-runtime-inputs-'));
  try {
    const database = join(dir, 'mongo');
    const signature = join(dir, 'signature');
    await writeFile(
      database,
      'mongodb://127.0.0.1:27018/p23_fixture?replicaSet=fixture\n',
    );
    await writeFile(signature, 'a'.repeat(64) + '\n');
    const env = {
      NODE_ENV: 'production',
      MONGODB_URI_FILE: database,
      AUTH_JWT_SECRET_FILE: signature,
      APP_LINK_ORIGIN: 'https://api.example.com',
      FCM_PROJECT_ID: '',
      NOTIFICATION_WORKER_MODE: 'external',
    };
    const config = runtimeEnvironment(env);
    assert.equal(config.NOTIFICATION_WORKER_MODE, 'external');
    assert.equal(config.FCM_PROJECT_ID, undefined);
    assert.equal(config.APP_LINK_ORIGIN, 'https://api.example.com');
    assert.throws(
      () => runtimeEnvironment({ ...env, AUTH_JWT_SECRET: 'b'.repeat(64) }),
      {
        name: 'ConfigurationError',
        fields: ['AUTH_JWT_SECRET', 'AUTH_JWT_SECRET_FILE'],
      },
    );
    assert.throws(
      () =>
        runtimeEnvironment({ ...env, MONGODB_URI_FILE: join(dir, 'missing') }),
      {
        name: 'ConfigurationError',
        fields: ['MONGODB_URI_FILE'],
      },
    );
  } finally {
    await rm(dir, { recursive: true });
  }
});

test('standalone worker reports readiness and consumes an inquiry after committing to the shared database', async () => {
  const db = await databaseFixture();
  const { config, logger } = fixture(undefined, { PORT: 0, HOST: '127.0.0.1' });
  let runtime: Awaited<ReturnType<typeof startWorker>> | undefined;
  try {
    const seed = await graph(db.models);
    const inquiry = await db.models.inquiries.create(seed.inquiryInput());
    const event = await db.models.pendingEvents.create({
      type: 'INQUIRY_CREATED',
      subjectId: inquiry._id,
    });
    runtime = await startWorker(
      config,
      logger,
      createDatabase(db.replica.getUri(db.connection.name)),
    );
    await request(runtime.server).get('/api/v1/ready').expect(200);
    await request(runtime.server).get('/api/v1/inquiries').expect(404);
    const end = Date.now() + 10000;
    while (
      !(await db.models.notifications.exists({
        eventId: event._id,
        recipientId: seed.owner._id,
      }))
    ) {
      assert.ok(
        Date.now() < end,
        'The standalone worker did not consume its event.',
      );
      await new Promise(resolve => setTimeout(resolve, 200));
    }
    assert.equal(await runtime.shutdown(), true);
  } finally {
    await runtime?.shutdown();
    await db.close();
  }
});
