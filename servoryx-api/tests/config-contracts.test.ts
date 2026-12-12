import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseEnvironment,
  ConfigurationError,
} from '../src/configs/environment';
import { moneySchema, toUtcDate, utcDateSchema } from '../src/shared/contracts';
import {
  cursorPage,
  decodeCursor,
  encodeCursor,
  parsePagination,
  type Cursor,
} from '../src/shared/pagination';
import { databaseStatusFromHello } from '../src/configs/database';

const position: Cursor = {
  v: 1,
  createdAt: '2026-12-11T10:00:00.000Z',
  id: '0123456789abcdef01234567',
};

test('configuration defaults, explicit origins/proxies and production URI validate without connecting', () => {
  const defaults = parseEnvironment({});
  assert.equal(defaults.PORT, 3000);
  assert.equal(defaults.JSON_BODY_LIMIT_BYTES, 65536);
  assert.deepEqual(defaults.CORS_ORIGINS, []);
  assert.deepEqual(defaults.TRUST_PROXY, []);
  const config = parseEnvironment({
    NODE_ENV: 'production',
    AUTH_JWT_SECRET: 'ab'.repeat(32),
    MONGODB_URI: 'mongodb://127.0.0.1:27018/isolated',
    CORS_ORIGINS: 'https://example.org,http://localhost:5173',
    TRUST_PROXY: '127.0.0.1/32,::1/128',
    PORT: '3100',
  });
  assert.equal(config.PORT, 3100);
  assert.deepEqual(config.TRUST_PROXY, ['127.0.0.1/32', '::1/128']);
});

test('invalid configuration fails closed and retains only field names, never failed values', () => {
  for (const input of [
    { NODE_ENV: 'prod' },
    { PORT: '0' },
    { PORT: '65536' },
    { PORT: '1.5' },
    { PORT: '' },
    { HOST: 'example.org' },
    { MONGODB_URI: 'https://dummy-user:dummy-secret@example.org' },
    { MONGODB_URI: 'mongodb://:invalid' },
    { CORS_ORIGINS: '*' },
    { CORS_ORIGINS: 'https://example.org/path' },
    { CORS_ORIGINS: 'https://example.org/' },
    { TRUST_PROXY: 'true' },
    { TRUST_PROXY: '1' },
    { TRUST_PROXY: '127.0.0.1/33' },
    { TRUST_PROXY: '0.0.0.0/0' },
    { TRUST_PROXY: '::/0' },
    { RATE_LIMIT_MAX: '-1' },
    { JSON_BODY_LIMIT_BYTES: '1048577' },
    { SHUTDOWN_TIMEOUT_MS: '0' },
    { NODE_ENV: 'production' },
  ]) {
    assert.throws(
      () => parseEnvironment(input),
      (error: unknown) => {
        assert.ok(error instanceof ConfigurationError);
        assert.ok(error.fields.length > 0);
        assert.ok(!JSON.stringify(error).includes('dummy-secret'));
        assert.ok(!error.message.includes('dummy-secret'));
        return true;
      },
    );
  }
});

test('money is a bounded canonical decimal string, supports zero and explicit two-decimal currencies', () => {
  assert.deepEqual(moneySchema.parse({ amount: '0.00', currencyCode: 'PKR' }), {
    amount: '0.00',
    currencyCode: 'PKR',
  });
  assert.equal(
    moneySchema.parse({ amount: '1200.00', currencyCode: 'USD' }).amount,
    '1200.00',
  );
  for (const amount of [
    1200,
    '-1.00',
    '1',
    '1.1',
    '1.001',
    '01.00',
    'NaN',
    'Infinity',
    '1e2',
    '1000000000000.00',
  ])
    assert.equal(
      moneySchema.safeParse({ amount, currencyCode: 'PKR' }).success,
      false,
    );
  assert.equal(
    moneySchema.safeParse({ amount: '1.00', currencyCode: 'XYZ' }).success,
    false,
  );
  assert.equal(
    moneySchema.safeParse({ amount: '1.00', currencyCode: 'PKR', extra: true })
      .success,
    false,
  );
});

test('dates normalize to UTC milliseconds and reject offsets, impossible dates or invalid Date', () => {
  assert.equal(
    toUtcDate(new Date('2026-12-11T15:00:00+05:00')),
    position.createdAt,
  );
  for (const value of [
    '2026-12-11',
    '2026-12-11T10:00:00Z',
    '2026-02-30T10:00:00.000Z',
    '2026-12-11T15:00:00.000+05:00',
  ])
    assert.equal(utcDateSchema.safeParse(value).success, false);
  assert.throws(() => toUtcDate(new Date('invalid')));
});

test('pagination rejects arrays, unknown keys, invalid bounds and malformed/noncanonical cursors', () => {
  assert.deepEqual(parsePagination({}), { limit: 20, cursor: undefined });
  const token = encodeCursor(position);
  assert.deepEqual(parsePagination({ limit: '100', cursor: token }), {
    limit: 100,
    cursor: position,
  });
  for (const value of [
    { limit: '0' },
    { limit: '101' },
    { limit: '01' },
    { limit: '1.5' },
    { limit: ['1', '2'] },
    { offset: '1' },
    { cursor: '' },
    { cursor: 'x'.repeat(257) },
    { cursor: '%%%bad' },
    { cursor: 'abc' },
    { cursor: token + '=' },
    {
      cursor: Buffer.from(JSON.stringify({ ...position, v: 2 })).toString(
        'base64url',
      ),
    },
    {
      cursor: Buffer.from(
        JSON.stringify({ ...position, tenantId: 'ignored' }),
      ).toString('base64url'),
    },
  ])
    assert.throws(() => parsePagination(value));
  assert.deepEqual(decodeCursor(token), position);
});

test('cursor pages use lookahead without leaking the extra row and finish with a null cursor', () => {
  const rows = [
    { ...position, id: '000000000000000000000003' },
    { ...position, id: '000000000000000000000002' },
    { ...position, id: '000000000000000000000001' },
  ];
  const page = cursorPage(rows, 2, row => row);
  assert.deepEqual(page.items, rows.slice(0, 2));
  assert.equal(page.page.hasMore, true);
  assert.deepEqual(decodeCursor(page.page.nextCursor!), rows[1]);
  assert.deepEqual(cursorPage(rows.slice(2), 2, row => row).page, {
    limit: 2,
    hasMore: false,
    nextCursor: null,
  });
  assert.deepEqual(
    cursorPage([], 20, () => position),
    { items: [], page: { limit: 20, hasMore: false, nextCursor: null } },
  );
  assert.throws(() => cursorPage(rows, 0, row => row));
});

test('readiness detects standalone, secondary, missing sessions and replica-set/sharded capabilities', () => {
  const primary = {
    isWritablePrimary: true,
    logicalSessionTimeoutMinutes: 30,
    maxWireVersion: 25,
  };
  assert.deepEqual(databaseStatusFromHello(primary), {
    connected: true,
    transactions: false,
  });
  assert.deepEqual(
    databaseStatusFromHello({ ...primary, setName: 'rs-test' }),
    { connected: true, transactions: true },
  );
  assert.deepEqual(databaseStatusFromHello({ ...primary, msg: 'isdbgrid' }), {
    connected: true,
    transactions: true,
  });
  assert.deepEqual(
    databaseStatusFromHello({
      ...primary,
      setName: 'rs-test',
      isWritablePrimary: false,
    }),
    { connected: false, transactions: false },
  );
  assert.equal(
    databaseStatusFromHello({
      isWritablePrimary: true,
      setName: 'rs-test',
      maxWireVersion: 25,
    }).transactions,
    false,
  );
});
