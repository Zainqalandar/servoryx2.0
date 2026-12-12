import mongoose from 'mongoose';
import {
  adminProvisionInput,
  provisionAdmin,
} from '../src/modules/auth/provision';
import { createModels } from '../src/shared/persistence/models';
import { databaseStatusFromHello } from '../src/configs/database';

async function main() {
  const input = adminProvisionInput.parse(process.env);
  // Explicit process environment only. An unrelated .env cannot select the target.
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error('Explicit database required.');
  const connection = await mongoose
    .createConnection(uri, {
      autoCreate: false,
      autoIndex: false,
      serverSelectionTimeoutMS: 5000,
    })
    .asPromise();
  try {
    const hello = await connection
      .db!.admin()
      .command({ hello: 1 }, { signal: AbortSignal.timeout(2000) });
    if (!databaseStatusFromHello(hello).transactions)
      throw new Error('Replica set required.');
    const models = createModels(connection);
    for (const model of [models.accounts, models.auditLogs]) {
      await model.createCollection();
      await model.createIndexes();
    }
    await provisionAdmin(connection, models, input);
    console.log('Admin account created and audited.');
  } finally {
    await connection.close();
  }
}

void main().catch(() => {
  console.error(
    'Admin provisioning failed. Check explicit environment, replica readiness and unique email.',
  );
  process.exitCode = 1;
});
