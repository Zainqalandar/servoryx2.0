import {
  mongoSpawnEnvironment,
  resolveMongoBinary,
} from '../../scripts/mongo-spawn-environment';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import {
  createDatabaseIndexes,
  createModels,
} from '../../src/shared/persistence/models';
import { developmentMongoVersion } from '../../src/configs/development-database';

/** Never accepts a URI/environment database: owns a fresh process, path and database. */
export async function databaseFixture() {
  await resolveMongoBinary();
  const replica = await MongoMemoryReplSet.create({
    binary: {
      version: developmentMongoVersion,
    },
    replSet: {
      count: 1,
      name: 'servoryx-test',
      storageEngine: 'wiredTiger',
      spawn: { env: mongoSpawnEnvironment() },
    },
  });
  const databaseName = 'servoryx_test_' + randomUUID().replaceAll('-', '');
  let connection: mongoose.Connection | undefined;
  try {
    connection = await mongoose
      .createConnection(replica.getUri(databaseName), {
        autoCreate: false,
        autoIndex: false,
      })
      .asPromise();
    const models = createModels(connection);
    await createDatabaseIndexes(models);
    const owned = connection;
    function assertOwned() {
      assert.equal(owned.name, databaseName);
      assert.match(owned.name, /^servoryx_test_[a-f0-9]{32}$/);
      assert.equal(owned.host, '127.0.0.1');
      assert.notEqual(owned.port, 27017);
    }
    return {
      connection: owned,
      models,
      replica,
      async clear() {
        assertOwned();
        for (const name of Object.keys(models))
          await owned.db!.collection(name).deleteMany({});
      },
      async close() {
        assertOwned();
        try {
          await owned.dropDatabase();
        } finally {
          await owned.close();
          await replica.stop();
        }
      },
    };
  } catch (error) {
    await connection?.close();
    await replica.stop();
    throw error;
  }
}
