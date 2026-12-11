import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import express from 'express';
import { listenHttp, startServer } from '../src/runtime';
import { fixture } from './helpers';
import type { Database } from '../src/configs/database';

function gate() {
  let resolve!: () => void;
  const promise = new Promise<void>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

test('importing app is inert: no env loading/validation, sockets, output or process listeners', () => {
  const result = spawnSync(
    process.execPath,
    [
      '--import',
      'tsx',
      '-e',
      `
    const assert = require('node:assert/strict');
    delete process.env.MONGODB_URI;
    process.env.PORT = 'invalid-on-purpose';
    const signals = ['SIGINT', 'SIGTERM', 'uncaughtException', 'unhandledRejection'];
    const counts = signals.map(signal => process.listenerCount(signal));
    const { createApp } = require('./src/app.ts');
    assert.equal(typeof createApp, 'function');
    assert.equal(process.env.MONGODB_URI, undefined);
    assert.deepEqual(signals.map(signal => process.listenerCount(signal)), counts);
    assert.equal(process.getActiveResourcesInfo().some(type => /TCP/i.test(type)), false);
  `,
    ],
    { cwd: process.cwd(), encoding: 'utf8', timeout: 10000 },
  );
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, '');
});

test('startup waits for configuration-supplied DB validation; failure disconnects without listening', async () => {
  const { config, logger } = fixture();
  config.PORT = 0;
  config.HOST = '127.0.0.1';
  const connecting = gate();
  const calls: string[] = [];
  const db: Database = {
    connect: async () => {
      calls.push('connect');
      await connecting.promise;
    },
    status: async () => {
      calls.push('status');
      return { connected: true, transactions: true };
    },
    disconnect: async () => {
      calls.push('disconnect');
    },
  };
  const starting = startServer(config, logger, db);
  assert.deepEqual(calls, ['connect']);
  connecting.resolve();
  const runtime = await starting;
  assert.deepEqual(calls, ['connect', 'status']);
  const address = runtime.server.address();
  assert.ok(address && typeof address === 'object');
  assert.equal(
    (await fetch(`http://127.0.0.1:${address.port}/api/v1/health`)).status,
    200,
  );
  assert.equal(await runtime.shutdown(), true);
  assert.deepEqual(calls, ['connect', 'status', 'disconnect']);
  const failed: string[] = [];
  await assert.rejects(
    startServer(config, logger, {
      connect: async () => {
        failed.push('connect');
      },
      status: async () => ({ connected: false, transactions: false }),
      disconnect: async () => {
        failed.push('disconnect');
      },
    }),
  );
  assert.deepEqual(failed, ['connect', 'disconnect']);
});

test('shutdown is idempotent, drains in-flight HTTP before disconnect and closes the listener', async () => {
  const { config, logger } = fixture();
  const entered = gate();
  const release = gate();
  const events: string[] = [];
  const app = express();
  app.get('/slow', async (_req, res) => {
    entered.resolve();
    await release.promise;
    events.push('response');
    res.json({ done: true });
  });
  const runtime = await listenHttp(
    app,
    { ...config, PORT: 0, HOST: '127.0.0.1' },
    logger,
    () => {
      events.push('drain');
    },
    async () => {
      events.push('disconnect');
    },
  );
  const address = runtime.server.address();
  assert.ok(address && typeof address === 'object');
  const url = `http://127.0.0.1:${address.port}/slow`;
  const pending = fetch(url);
  await entered.promise;
  const stopping = runtime.shutdown();
  assert.equal(runtime.shutdown(), stopping);
  assert.deepEqual(events, ['drain']);
  release.resolve();
  assert.equal((await pending).status, 200);
  assert.equal(await stopping, true);
  assert.deepEqual(events, ['drain', 'response', 'disconnect']);
  assert.equal(runtime.server.listening, false);
  await assert.rejects(fetch(url));
});

test('shutdown deadline destroys stuck HTTP and attempts DB disconnect exactly once', async () => {
  const { config, logger } = fixture();
  const entered = gate();
  let disconnected = 0;
  const app = express();
  app.get('/stuck', () => {
    entered.resolve();
  });
  const runtime = await listenHttp(
    app,
    { ...config, PORT: 0, HOST: '127.0.0.1', SHUTDOWN_TIMEOUT_MS: 100 },
    logger,
    () => undefined,
    async () => {
      disconnected++;
    },
  );
  const address = runtime.server.address();
  assert.ok(address && typeof address === 'object');
  const pending = fetch(`http://127.0.0.1:${address.port}/stuck`).catch(
    () => undefined,
  );
  await entered.promise;
  assert.equal(await runtime.shutdown(), false);
  await pending;
  assert.equal(disconnected, 1);
});

test('shutdown deadline also bounds a hung DB disconnect and reports disconnect errors', async () => {
  const { config, logger } = fixture();
  const databaseGate = gate();
  const runtime = await listenHttp(
    express(),
    { ...config, PORT: 0, HOST: '127.0.0.1', SHUTDOWN_TIMEOUT_MS: 100 },
    logger,
    () => undefined,
    () => databaseGate.promise,
  );
  assert.equal(await runtime.shutdown(), false);
  databaseGate.resolve();
  const failed = await listenHttp(
    express(),
    { ...config, PORT: 0, HOST: '127.0.0.1' },
    logger,
    () => undefined,
    async () => {
      throw new Error('fixture disconnect failure');
    },
  );
  assert.equal(await failed.shutdown(), false);
});
