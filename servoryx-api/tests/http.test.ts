import { test } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { Router } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { fixture } from './helpers';
import { AppError } from '../src/shared/errors';
import { success, utcDateSchema } from '../src/shared/contracts';
import { parsePagination } from '../src/shared/pagination';

const id = '4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d';
const dummySecret = 'fixture-private-content-never-log';
function bodyRoutes() {
  const routes = Router();
  routes.post('/fixture', (req, res) => {
    const body = z
      .strictObject({ title: z.string().min(1).max(32) })
      .parse(req.body);
    res.status(201).json(success(req, body));
  });
  routes.get('/list-fixture', (req, res) => {
    res.json(success(req, parsePagination(req.query)));
  });
  return routes;
}

test('legacy smoke, Swagger UI and OpenAPI remain reachable with security headers', async () => {
  const { app } = fixture();
  const smoke = await request(app).get('/api/test').expect(200);
  assert.deepEqual(smoke.body, {
    success: true,
    message: 'Servoryx local API is working.',
  });
  assert.equal(smoke.headers['x-content-type-options'], 'nosniff');
  assert.equal(smoke.headers['x-powered-by'], undefined);
  assert.equal(smoke.headers['cache-control'], 'no-store');
  assert.ok(smoke.headers['content-security-policy']);
  const ui = await request(app).get('/api-docs/').expect(200);
  assert.match(ui.text, /Swagger UI/);
  assert.equal(ui.headers['content-security-policy'], undefined);
  assert.equal(ui.headers['x-content-type-options'], 'nosniff');
  const spec = await request(app).get('/api-docs.json').expect(200);
  assert.ok(spec.headers['content-security-policy']);
  assert.equal(spec.body.openapi, '3.0.3');
  assert.ok(spec.body.paths['/api/test']);
  assert.ok(spec.body.paths['/api/v1/ready']);
});

test('valid request UUID is correlated in response; unsafe or duplicate IDs are replaced', async () => {
  const { app } = fixture();
  const response = await request(app)
    .get('/api/v1/health')
    .set('X-Request-ID', id)
    .expect(200);
  assert.equal(response.headers['x-request-id'], id);
  assert.equal(response.body.meta.requestId, id);
  assert.equal(
    utcDateSchema.safeParse(response.body.meta.timestamp).success,
    true,
  );
  assert.deepEqual(response.body.data, { status: 'alive' });
  for (const value of [dummySecret, id + ', ' + id]) {
    const replaced = await request(app)
      .get('/api/v1/health')
      .set('X-Request-ID', value)
      .expect(200);
    assert.match(String(replaced.headers['x-request-id']), /^[0-9a-f-]{36}$/);
    assert.notEqual(replaced.headers['x-request-id'], value);
  }
});

test('liveness, readiness and not-found remain distinct when DB is unavailable or standalone', async () => {
  const { app, state } = fixture();
  await request(app).get('/api/v1/ready').expect(200);
  state.database = { connected: true, transactions: false };
  const standalone = await request(app).get('/api/v1/ready').expect(503);
  assert.equal(standalone.body.error.code, 'NOT_READY');
  assert.deepEqual(standalone.body.error.details, [
    { path: 'transactions', code: 'TRANSACTIONS_REQUIRED' },
  ]);
  state.database = { connected: false, transactions: false };
  await request(app).get('/api/v1/health').expect(200);
  await request(app).get('/api/test').expect(200);
  const missing = await request(app)
    .get('/api/v1/missing')
    .set('X-Request-ID', id)
    .expect(404);
  assert.equal(missing.body.error.code, 'NOT_FOUND');
  assert.equal(missing.body.meta.requestId, id);
  const ready = await request(app).get('/api/v1/ready').expect(503);
  assert.deepEqual(ready.body.error.details, [
    { path: 'database', code: 'DATABASE_UNAVAILABLE' },
  ]);
  assert.equal(ready.headers['retry-after'], '5');
  state.draining = true;
  assert.equal(
    (await request(app).get('/api/v1/ready').expect(503)).body.error.code,
    'SHUTTING_DOWN',
  );
  await request(app).get('/api/v1/health').expect(200);
  await request(app).get('/api/test').expect(503);
});

test('body, query and unknown fields validate with bounded errors, without echoing input', async () => {
  const { app } = fixture(bodyRoutes());
  const valid = await request(app)
    .post('/api/v1/fixture')
    .send({ title: 'Retained value' })
    .expect(201);
  assert.deepEqual(valid.body.data, { title: 'Retained value' });
  for (const body of [
    { title: '' },
    { title: 1 },
    { title: 'Valid', [dummySecret]: true },
  ]) {
    const invalid = await request(app)
      .post('/api/v1/fixture')
      .send(body)
      .expect(400);
    assert.equal(invalid.body.error.code, 'VALIDATION_ERROR');
    assert.ok(!JSON.stringify(invalid.body).includes(dummySecret));
  }
  await request(app).get('/api/v1/health?unexpected=1').expect(400);
  await request(app).get('/api/v1/list-fixture?limit=100').expect(200);
  for (const query of [
    'limit=101',
    'limit=1&limit=2',
    'cursor=abc',
    'offset=2',
  ])
    assert.equal(
      (
        await request(app)
          .get('/api/v1/list-fixture?' + query)
          .expect(400)
      ).body.error.code,
      'VALIDATION_ERROR',
    );
});

test('malformed, scalar, oversized, non-JSON and compressed bodies get correct HTTP errors', async () => {
  const { app } = fixture(bodyRoutes(), { JSON_BODY_LIMIT_BYTES: 1024 });
  for (const text of [
    '{"title":',
    '"scalar"',
    '{"password":"' + dummySecret + '",',
  ]) {
    const response = await request(app)
      .post('/api/v1/fixture')
      .type('json')
      .send(text)
      .expect(400);
    assert.equal(response.body.error.code, 'INVALID_JSON');
    assert.ok(!response.text.includes(dummySecret));
  }
  assert.equal(
    (
      await request(app)
        .post('/api/v1/fixture')
        .send({ title: 'x'.repeat(2000) })
        .expect(413)
    ).body.error.code,
    'PAYLOAD_TOO_LARGE',
  );
  assert.equal(
    (
      await request(app)
        .post('/api/v1/fixture')
        .type('text')
        .send(dummySecret)
        .expect(415)
    ).body.error.code,
    'UNSUPPORTED_MEDIA_TYPE',
  );
  await request(app)
    .post('/api/v1/fixture')
    .type('json')
    .set('Content-Encoding', 'gzip')
    .send('{}')
    .expect(415);
  await request(app)
    .post('/api/v1/fixture')
    .set('Content-Type', 'application/json; charset=iso-8859-1')
    .send('{}')
    .expect(415);
  await request(app)
    .get('/api/v1/' + 'x'.repeat(4100))
    .expect(414);
});

test('typed, validation, duplicate-key, connectivity and unexpected errors use actual causes', async () => {
  const errors: [unknown, number, string][] = [
    [
      new AppError(403, 'FORBIDDEN', 'Action is not permitted.'),
      403,
      'FORBIDDEN',
    ],
    [
      new mongoose.Error.CastError('ObjectId', dummySecret, '_id'),
      400,
      'VALIDATION_ERROR',
    ],
    [new mongoose.Error.ValidationError(), 400, 'VALIDATION_ERROR'],
    [
      new mongoose.mongo.MongoServerError({
        code: 11000,
        message: dummySecret,
      }),
      409,
      'CONFLICT',
    ],
    [
      new mongoose.mongo.MongoNetworkError(dummySecret),
      503,
      'DATABASE_UNAVAILABLE',
    ],
    [
      new mongoose.Error.MongooseServerSelectionError(dummySecret),
      503,
      'DATABASE_UNAVAILABLE',
    ],
    [new Error(dummySecret), 500, 'INTERNAL_ERROR'],
    [{ status: 401, message: dummySecret }, 500, 'INTERNAL_ERROR'],
  ];
  for (const [error, status, code] of errors) {
    const routes = Router();
    routes.get('/failure', async () => {
      throw error;
    });
    const { app, state, logs } = fixture(routes, {}, true);
    state.database = { connected: false, transactions: false };
    const response = await request(app).get('/api/v1/failure').expect(status);
    assert.equal(response.body.error.code, code);
    assert.ok(!response.text.includes(dummySecret));
    assert.ok(!('stack' in response.body.error));
    const completion = logs
      .map(line => JSON.parse(line))
      .find(entry => entry.res);
    assert.equal(completion.err.code, code);
    assert.equal(completion.level, status >= 500 ? 50 : 40);
    assert.ok(!logs.join('').includes(dummySecret));
  }
});

test('CORS permits exact origins and native requests, rejects others and handles preflight', async () => {
  const { app } = fixture(undefined, {
    CORS_ORIGINS: ['https://client.example'],
  });
  await request(app).get('/api/test').expect(200);
  const allowed = await request(app)
    .get('/api/test')
    .set('Origin', 'https://client.example')
    .expect(200);
  assert.equal(
    allowed.headers['access-control-allow-origin'],
    'https://client.example',
  );
  assert.equal(allowed.headers['access-control-allow-credentials'], undefined);
  assert.match(
    String(allowed.headers['access-control-expose-headers']),
    /X-Request-ID/,
  );
  assert.equal(
    (
      await request(app)
        .get('/api/test')
        .set('Origin', 'https://client.example.evil')
        .expect(403)
    ).body.error.code,
    'CORS_ORIGIN_DENIED',
  );
  const preflight = await request(app)
    .options('/api/v1/future')
    .set('Origin', 'https://client.example')
    .set('Access-Control-Request-Method', 'POST')
    .set('Access-Control-Request-Headers', 'content-type,x-request-id')
    .expect(204);
  assert.match(
    String(preflight.headers['access-control-allow-headers']),
    /X-Request-ID/,
  );
});

test('IP budget returns standard headers/Retry-After and excludes health/readiness probes', async () => {
  const { app } = fixture(undefined, { RATE_LIMIT_MAX: 1 });
  await request(app).get('/api/test').expect(200);
  const response = await request(app).get('/api/test').expect(429);
  assert.equal(response.body.error.code, 'RATE_LIMITED');
  assert.ok(Number(response.headers['retry-after']) > 0);
  assert.ok(response.headers.ratelimit);
  assert.equal(response.headers['x-ratelimit-limit'], undefined);
  await request(app).get('/api/v1/health').expect(200);
  await request(app).get('/api/v1/ready').expect(200);
});

test('untrusted forwarded headers cannot evade the IP budget; trusted CIDR uses client IP', async () => {
  const untrusted = fixture(undefined, { RATE_LIMIT_MAX: 1 });
  await request(untrusted.app)
    .get('/api/test')
    .set('X-Forwarded-For', '192.0.2.1')
    .expect(200);
  await request(untrusted.app)
    .get('/api/test')
    .set('X-Forwarded-For', '192.0.2.2')
    .expect(429);
  const trusted = fixture(undefined, {
    RATE_LIMIT_MAX: 1,
    TRUST_PROXY: ['127.0.0.1/32', '::ffff:127.0.0.1/128'],
  });
  await request(trusted.app)
    .get('/api/test')
    .set('X-Forwarded-For', '192.0.2.1')
    .expect(200);
  await request(trusted.app)
    .get('/api/test')
    .set('X-Forwarded-For', '192.0.2.2')
    .expect(200);
  await request(trusted.app)
    .get('/api/test')
    .set('X-Forwarded-For', '192.0.2.2')
    .expect(429);
});

test('structured logs correlate requests and exclude secrets, raw paths/query, headers and exception details', async () => {
  const routes = Router();
  routes.post('/private/:value', async () => {
    throw new Error(dummySecret);
  });
  const { app, logs, logger } = fixture(routes, {}, true);
  await request(app)
    .post('/api/v1/private/' + dummySecret + '?token=' + dummySecret)
    .set('Authorization', 'Bearer ' + dummySecret)
    .set('Cookie', 'session=' + dummySecret)
    .set('X-Request-ID', id)
    .send({ password: dummySecret, message: dummySecret })
    .expect(500);
  logger.info(
    {
      password: dummySecret,
      token: dummySecret,
      body: { private: dummySecret },
      user: { passwordHash: dummySecret },
      err: new Error(dummySecret),
    },
    'Redaction fixture',
  );
  assert.ok(logs.length >= 2);
  assert.ok(!logs.join('').includes(dummySecret));
  const entries = logs.map(line => JSON.parse(line));
  assert.ok(entries.some(entry => entry.reqId === id));
  assert.ok(entries.some(entry => entry.res?.statusCode === 500));
  assert.ok(
    entries.every(entry => entry.time && entry.service === 'servoryx-api'),
  );
});

test('partial-response errors close the connection and keep private errors out of logs', async () => {
  const routes = Router();
  routes.get('/partial', (_req, res) => {
    res.write('Partial fixture response');
    throw new Error(dummySecret);
  });
  const { app, logs } = fixture(routes, {}, true);
  await assert.rejects(request(app).get('/api/v1/partial'));
  assert.ok(!logs.join('').includes(dummySecret));
});

test('production adds HSTS while development avoids forcing HTTPS on local Swagger', async () => {
  const production = fixture(undefined, { NODE_ENV: 'production' });
  const response = await request(production.app)
    .get('/api/v1/health')
    .expect(200);
  assert.match(
    String(response.headers['strict-transport-security']),
    /max-age=31536000/,
  );
  const development = await request(fixture().app)
    .get('/api/v1/health')
    .expect(200);
  assert.equal(development.headers['strict-transport-security'], undefined);
  assert.ok(
    !String(development.headers['content-security-policy']).includes(
      'upgrade-insecure-requests',
    ),
  );
});
