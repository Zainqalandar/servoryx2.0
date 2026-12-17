import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import { demoDatabaseName, seedDemo } from '../../scripts/seed-demo';
import { createDatabase } from '../../src/configs/database';
import { startServer } from '../../src/runtime';
import { createModels } from '../../src/shared/persistence/models';
import { databaseFixture } from '../database/fixture';
import { fixture } from '../helpers';

/** Uses the handover dataset, but never opens the persistent demo database. */
export async function startAcceptanceDemo(port = 0) {
  const db = await databaseFixture();
  const uri = db.replica.getUri(demoDatabaseName);
  const password = randomUUID();
  let runtime: Awaited<ReturnType<typeof startServer>> | undefined;
  let seedConnection: mongoose.Connection | undefined;
  async function close() {
    try {
      await runtime?.shutdown();
    } finally {
      try {
        await seedConnection?.close();
      } finally {
        await db.close();
      }
    }
  }
  try {
    seedConnection = mongoose.createConnection(uri, {
      autoCreate: false,
      autoIndex: false,
    });
    await seedConnection.asPromise();
    const models = createModels(seedConnection);
    await seedDemo(seedConnection, models, password);
    const { config, logger } = fixture(undefined, {
      HOST: '127.0.0.1',
      PORT: port,
      // All test clients share one loopback IP; keep the real limiter enabled.
      RATE_LIMIT_MAX: 1000,
    });
    const database = createDatabase(uri);
    runtime = await startServer(config, logger, database);
    const address = runtime.server.address();
    assert.ok(address && typeof address !== 'string');
    return {
      origin: `http://127.0.0.1:${address.port}`,
      password,
      models,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}
