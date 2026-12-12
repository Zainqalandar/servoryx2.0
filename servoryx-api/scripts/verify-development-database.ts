import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import assert from 'node:assert/strict';
import { join, resolve } from 'node:path';
import { homedir } from 'node:os';
import { readFile } from 'node:fs/promises';
import {
  developmentReplicaUri,
  developmentReplicaName,
  developmentMongoPort,
} from '../src/configs/development-database';
import { inTransaction } from '../src/shared/persistence/models';

async function main() {
  const databaseName = 'servoryx_probe_' + randomUUID().replaceAll('-', '');
  const connection = await mongoose
    .createConnection(developmentReplicaUri, {
      dbName: databaseName,
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    })
    .asPromise();
  let owned = false;
  try {
    const root = join(homedir(), '.local', 'share', 'servoryx', 'mongo-rs');
    const opts = await connection.db!.admin().command({ getCmdLineOpts: 1 });
    const status = await connection.db!.admin().command({ serverStatus: 1 });
    const hello = await connection.db!.admin().command({ hello: 1 });
    assert.equal(
      resolve(opts.parsed?.storage?.dbPath ?? ''),
      resolve(root, 'data'),
    );
    assert.equal(
      status.pid,
      Number(await readFile(join(root, 'mongod.pid'), 'utf8')),
    );
    assert.equal(hello.setName, developmentReplicaName);
    assert.equal(hello.isWritablePrimary, true);
    assert.equal(connection.port, developmentMongoPort);
    assert.equal(connection.name, databaseName);
    owned = true;
    await connection.db!.createCollection('probeA');
    await connection.db!.createCollection('probeB');
    const write = async (session: mongoose.ClientSession, abort: boolean) => {
      await connection
        .db!.collection('probeA')
        .insertOne({ probe: true }, { session });
      await connection
        .db!.collection('probeB')
        .insertOne({ probe: true }, { session });
      if (abort) throw new Error('Intentional disposable probe rollback');
    };
    await assert.rejects(
      inTransaction(connection, session => write(session, true)),
    );
    for (const name of ['probeA', 'probeB'])
      assert.equal(await connection.db!.collection(name).countDocuments(), 0);
    await inTransaction(connection, session => write(session, false));
    for (const name of ['probeA', 'probeB'])
      assert.equal(await connection.db!.collection(name).countDocuments(), 1);
    console.log(
      'Development replica set: real two-collection rollback and commit PASS; owned disposable probe database will be removed.',
    );
  } finally {
    try {
      if (owned) {
        assert.equal(connection.name, databaseName);
        assert.match(connection.name, /^servoryx_probe_[a-f0-9]{32}$/);
        await connection.dropDatabase();
      }
    } finally {
      await connection.close();
    }
  }
}
void main().catch(() => {
  console.error(
    'Development transaction probe failed; existing development/legacy data was not reset.',
  );
  process.exitCode = 1;
});
