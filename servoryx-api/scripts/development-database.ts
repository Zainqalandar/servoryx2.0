import {
  mongoSpawnEnvironment,
  resolveMongoBinary,
} from './mongo-spawn-environment';
import mongoose from 'mongoose';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  mkdir,
  readFile,
  writeFile,
  readdir,
  open,
  unlink,
} from 'node:fs/promises';
import {
  developmentMongoVersion,
  developmentMongoPort,
  developmentReplicaName,
  developmentReplicaUri,
} from '../src/configs/development-database';
class SetupError extends Error {}
const root = join(homedir(), '.local', 'share', 'servoryx', 'mongo-rs');
const dataPath = join(root, 'data');
const markerPath = join(root, 'servoryx.json');
const pidPath = join(root, 'mongod.pid');
const directUri = `mongodb://127.0.0.1:${developmentMongoPort}/admin?directConnection=true`;
const delay = (ms: number) =>
  new Promise(resolveDelay => setTimeout(resolveDelay, ms));
async function connect() {
  const client = new mongoose.mongo.MongoClient(directUri, {
    serverSelectionTimeoutMS: 800,
    socketTimeoutMS: 2000,
    connectTimeoutMS: 2000,
  });
  try {
    await client.connect();
    return client;
  } catch {
    await client.close();
    return null;
  }
}
async function assertOwned(client: mongoose.mongo.MongoClient) {
  const opts = await client.db('admin').command({ getCmdLineOpts: 1 });
  const status = await client.db('admin').command({ serverStatus: 1 });
  const pid = Number(await readFile(pidPath, 'utf8'));
  if (
    resolve(opts.parsed?.storage?.dbPath ?? '') !== resolve(dataPath) ||
    (opts.parsed?.replication?.replSetName ??
      opts.parsed?.replication?.replSet) !== developmentReplicaName ||
    status.pid !== pid
  )
    throw new SetupError(
      'Ownership check failed; existing listener will not be changed.',
    );
  return pid;
}
async function prepareDirectory() {
  await mkdir(root, { recursive: true, mode: 0o700 });
  let marker;
  try {
    marker = JSON.parse(await readFile(markerPath, 'utf8'));
  } catch (error) {
    if (
      !(
        error &&
        typeof error === 'object' &&
        'code' in error &&
        error.code === 'ENOENT'
      )
    )
      throw error;
    const existing = await readdir(root);
    if (existing.length)
      throw new SetupError(
        'Unmarked development directory must not be adopted.',
      );
    marker = { schema: 1, version: developmentMongoVersion };
    await writeFile(markerPath, JSON.stringify(marker), {
      flag: 'wx',
      mode: 0o600,
    });
  }
  if (marker.schema !== 1 || marker.version !== developmentMongoVersion)
    throw new SetupError(
      'Development data version requires explicit migration.',
    );
  await mkdir(dataPath, { recursive: true, mode: 0o700 });
}
async function start() {
  await prepareDirectory();
  let client = await connect();
  let spawned: ReturnType<typeof spawn> | undefined;
  try {
    if (client) await assertOwned(client);
    else {
      const binary = await resolveMongoBinary();
      spawned = spawn(
        binary,
        [
          '--bind_ip',
          '127.0.0.1',
          '--port',
          String(developmentMongoPort),
          '--replSet',
          developmentReplicaName,
          '--dbpath',
          dataPath,
          '--oplogSize',
          '128',
          '--logpath',
          join(root, 'mongod.log'),
          '--logappend',
        ],
        { detached: true, stdio: 'ignore', env: mongoSpawnEnvironment() },
      );
      await once(spawned, 'spawn');
      await writeFile(pidPath, String(spawned.pid), { mode: 0o600 });
      spawned.unref();
      for (let attempt = 0; attempt < 60 && !client; attempt++) {
        await delay(200);
        client = await connect();
      }
      if (!client) throw new SetupError('Development MongoDB did not start.');
      await assertOwned(client);
    }
    const admin = client.db('admin');
    try {
      const config = await admin.command({ replSetGetConfig: 1 });
      if (
        config.config._id !== developmentReplicaName ||
        config.config.members.length !== 1 ||
        config.config.members[0].host !== `127.0.0.1:${developmentMongoPort}`
      )
        throw new SetupError('Unexpected replica configuration.');
    } catch (error) {
      if (
        !(error instanceof mongoose.mongo.MongoServerError) ||
        error.code !== 94
      )
        throw error;
      await admin.command({
        replSetInitiate: {
          _id: developmentReplicaName,
          members: [{ _id: 0, host: `127.0.0.1:${developmentMongoPort}` }],
        },
      });
    }
    for (let attempt = 0; attempt < 100; attempt++) {
      const hello = await admin.command({ hello: 1 });
      if (hello.isWritablePrimary && hello.setName === developmentReplicaName) {
        console.log(
          `Development replica set ready: MongoDB ${developmentMongoVersion}, port ${developmentMongoPort}. Existing 27017 data untouched.`,
        );
        return;
      }
      await delay(200);
    }
    throw new SetupError('Replica set primary election timed out.');
  } catch (error) {
    // Only the child spawned by this invocation may be stopped on startup failure.
    if (spawned?.pid) spawned.kill('SIGTERM');
    throw error;
  } finally {
    await client?.close();
  }
}
async function main() {
  const command = process.argv[2];
  if (command === 'start') {
    await prepareDirectory();
    const lockPath = join(root, 'start.lock');
    const lock = await open(lockPath, 'wx', 0o600);
    try {
      await lock.writeFile(String(process.pid));
      return await start();
    } finally {
      await lock.close();
      await unlink(lockPath);
    }
  }
  if (command === 'api') {
    const client = await connect();
    if (!client) throw new SetupError('Start db:dev first.');
    try {
      await assertOwned(client);
    } finally {
      await client.close();
    }
    const child = spawn(
      process.execPath,
      [require.resolve('tsx/cli'), 'watch', 'src/server.ts'],
      {
        stdio: 'inherit',
        env: { ...process.env, MONGODB_URI: developmentReplicaUri },
      },
    );
    process.once('SIGINT', () => child.kill('SIGINT'));
    process.once('SIGTERM', () => child.kill('SIGTERM'));
    child.on('error', () => {
      process.exitCode = 1;
    });
    child.on('exit', code => {
      process.exitCode = code ?? 1;
    });
    return;
  }
  if (command !== 'status' && command !== 'stop')
    throw new SetupError('Use start, status, stop or api.');
  const client = await connect();
  if (!client) {
    console.log('Development replica set is stopped. Data retained.');
    return;
  }
  try {
    const pid = await assertOwned(client);
    if (command === 'status') {
      const hello = await client.db('admin').command({ hello: 1 });
      console.log(
        JSON.stringify({
          port: developmentMongoPort,
          primary: hello.isWritablePrimary,
          replicaSet: hello.setName,
        }),
      );
    } else {
      process.kill(pid, 'SIGTERM');
      for (let attempt = 0; attempt < 100; attempt++) {
        try {
          process.kill(pid, 0);
        } catch {
          console.log(
            'Development replica set stopped. Persistent data retained.',
          );
          return;
        }
        await delay(100);
      }
      throw new SetupError(
        'Stop timed out; no forced kill or data deletion performed.',
      );
    }
  } finally {
    await client.close();
  }
}
void main().catch(error => {
  console.error(
    error instanceof SetupError ? error.message : 'Driver/OS startup failure',
  );
  console.error(
    'Development database command failed. Check port ownership, directory/version, binary availability and the runbook; no existing data was reset.',
  );
  process.exitCode = 1;
});
