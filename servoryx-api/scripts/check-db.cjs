// Setup diagnostic only: no document values, connection strings or writes.
require('dotenv').config({ quiet: true });
const mongoose = require('mongoose');

async function main() {
  try {
    await mongoose.connect(
      process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/servoryx_local',
      { serverSelectionTimeoutMS: 5000 },
    );
    const db = mongoose.connection.db;
    const hello = await db.admin().command({ hello: 1 });
    const build = await db.admin().command({ buildInfo: 1 });
    const itemsExist = await db.listCollections({ name: 'items' }, { nameOnly: true }).hasNext();
    console.log(JSON.stringify({
      serverVersion: build.version,
      topology: hello.setName ? 'replica-set' : hello.msg === 'isdbgrid' ? 'mongos' : 'standalone',
      writable: hello.isWritablePrimary === true,
      itemsCount: itemsExist ? await db.collection('items').countDocuments() : null,
      itemsIndexes: itemsExist ? (await db.collection('items').indexes()).map(index => index.name) : [],
    }, null, 2));
  } catch (error) {
    // Driver error messages can contain credentials/hostnames. Output only the class.
    console.error(`MongoDB setup check failed (${error.name}). Check connectivity and server configuration.`);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

void main();
