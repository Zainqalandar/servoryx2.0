import mongoose from 'mongoose';
import { developmentReplicaUri } from '../src/configs/development-database';
import { databaseStatusFromHello } from '../src/configs/database';
import {
  createModels,
  createDatabaseIndexes,
} from '../src/shared/persistence/models';
async function main() {
  // Intentionally fixed local development target, never .env's legacy/production DB.
  const connection = await mongoose
    .createConnection(developmentReplicaUri, {
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    })
    .asPromise();
  try {
    const status = databaseStatusFromHello(
      await connection.db!.admin().command({ hello: 1 }),
    );
    if (!status.transactions)
      throw new Error('Transaction-capable primary required.');
    await createDatabaseIndexes(createModels(connection));
    console.log(
      'Created/verified additive indexes for 24 Servoryx collections in the separate development replica set.',
    );
  } finally {
    await connection.close();
  }
}
void main().catch(() => {
  console.error(
    'Index creation failed; no indexes/data were dropped. Resolve conflicts explicitly.',
  );
  process.exitCode = 1;
});
