import { ApiError, send } from '../src/services/http';
import { secureSession } from '../src/services/storage';
import {
  account as schema,
  type SessionResponse,
} from '../src/services/authContracts';
import {
  authorized,
  realtimeAccess,
  restoreSession,
  signOut,
  startSession,
  useSession,
} from '../src/services/session';
import { queryClient, onSessionEnd } from '../src/services/queryClient';

jest.mock('../src/services/http', () => ({
  ...jest.requireActual('../src/services/http'),
  send: jest.fn(),
}));
const sendMock = jest.mocked(send);
const identity = {
  id: '674000000000000000000001',
  name: 'Test Customer',
  email: 'customer@example.test',
  role: 'CUSTOMER' as const,
  createdAt: '2026-12-12T10:00:00.000Z',
};
const session = (serial: number): SessionResponse => ({
  account: identity,
  accessToken: `fixture-${serial}`,
  refreshToken: String(serial).repeat(43),
  installationId: '4efcbeb9-8e2a-4f32-b7b8-e5ce2130123d',
  accessExpiresAt: new Date(Date.now() + 60000).toISOString(),
  refreshExpiresAt: '2030-01-01T00:00:00.000Z',
});
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}
beforeEach(() => {
  sendMock.mockReset();
});
afterEach(async () => {
  sendMock.mockResolvedValue(undefined);
  await signOut();
  jest.restoreAllMocks();
});

test('concurrent expired requests share refresh and a delayed old response reuses the new token', async () => {
  sendMock.mockResolvedValueOnce(session(1));
  await startSession({ email: identity.email, password: 'fixture-password' });
  const rotating = deferred<SessionResponse>();
  const late = deferred<void>();
  const started = deferred<void>();
  let oldRequests = 0;
  sendMock.mockImplementation(async (_contract, config, token) => {
    if (config.url === '/auth/refresh') {
      started.resolve(undefined);
      return rotating.promise;
    }
    if (token === 'fixture-1') {
      if (++oldRequests === 3) await late.promise;
      throw new ApiError('ACCESS_EXPIRED', 401);
    }
    return identity;
  });
  const results = Array.from({ length: 3 }, () =>
    authorized(schema, { url: '/me' }),
  );
  await started.promise;
  rotating.resolve(session(2));
  await Promise.all(results.slice(0, 2));
  late.resolve(undefined);
  await expect(results[2]).resolves.toEqual(identity);
  expect(
    sendMock.mock.calls.filter(([, config]) => config.url === '/auth/refresh'),
  ).toHaveLength(1);
  expect(useSession.getState().session.state).toBe('active');
});

test('logout wins against a late rotation and clears credentials, query cache and scoped subscriptions', async () => {
  sendMock.mockResolvedValueOnce(session(1));
  const write = jest.spyOn(secureSession, 'write');
  const clear = jest.spyOn(secureSession, 'clear');
  await startSession({ email: identity.email, password: 'fixture-password' });
  queryClient.setQueryData(['private'], 'project data');
  const dispose = jest.fn();
  onSessionEnd(dispose);
  const rotating = deferred<SessionResponse>();
  const started = deferred<void>();
  sendMock.mockImplementation(async (_contract, config) => {
    if (config.url === '/auth/refresh') {
      started.resolve(undefined);
      return rotating.promise;
    }
    if (config.url === '/auth/logout') return undefined;
    throw new ApiError('ACCESS_EXPIRED', 401);
  });
  const pending = authorized(schema, { url: '/me' }).catch(error => error);
  await started.promise;
  await signOut();
  rotating.resolve(session(2));
  expect(await pending).toMatchObject({ code: 'CANCELLED' });
  expect(write).toHaveBeenCalledTimes(1);
  expect(clear).toHaveBeenCalledTimes(1);
  expect(dispose).toHaveBeenCalledTimes(1);
  expect(queryClient.getQueryData(['private'])).toBeUndefined();
  expect(useSession.getState().session.state).toBe('guest');
});

test('restoration keeps the secure credential on a network failure and rotates on retry', async () => {
  jest.spyOn(secureSession, 'read').mockResolvedValue({
    refreshToken: session(1).refreshToken,
    installationId: session(1).installationId,
  });
  const clear = jest.spyOn(secureSession, 'clear');
  sendMock
    .mockRejectedValueOnce(new ApiError('NETWORK'))
    .mockResolvedValueOnce(session(2));
  await restoreSession();
  expect(useSession.getState().session).toEqual({
    state: 'restoreError',
    code: 'NETWORK',
  });
  expect(clear).not.toHaveBeenCalled();
  await restoreSession();
  expect(useSession.getState().session).toEqual({
    state: 'active',
    accountId: identity.id,
    role: 'CUSTOMER',
  });
});

test('server revocation clears profile data and secure session', async () => {
  sendMock.mockResolvedValueOnce(session(1));
  await startSession({ email: identity.email, password: 'fixture-password' });
  const clear = jest.spyOn(secureSession, 'clear');
  sendMock.mockRejectedValueOnce(new ApiError('ACCOUNT_BLOCKED', 403));
  await expect(authorized(schema, { url: '/me' })).rejects.toMatchObject({
    code: 'ACCOUNT_BLOCKED',
  });
  expect(clear).toHaveBeenCalled();
  expect(queryClient.getQueryCache().getAll()).toHaveLength(0);
  expect(useSession.getState().session.state).toBe('guest');
});

test('a rejected socket token shares the REST rotation and a stopped socket cannot get the replacement', async () => {
  sendMock.mockResolvedValueOnce(session(1));
  await startSession({ email: identity.email, password: 'fixture-password' });
  const rotating = deferred<SessionResponse>();
  const stopped = new AbortController();
  sendMock.mockImplementation(async (_contract, config, token) => {
    if (config.url === '/auth/refresh') return rotating.promise;
    if (token === 'fixture-1') throw new ApiError('ACCESS_EXPIRED', 401);
    return identity;
  });
  const live = realtimeAccess(new AbortController().signal, 'fixture-1');
  const abandoned = realtimeAccess(stopped.signal, 'fixture-1').catch(
    error => error,
  );
  const rest = authorized(schema, { url: '/me' });
  stopped.abort();
  rotating.resolve(session(2));
  await expect(live).resolves.toBe('fixture-2');
  await expect(abandoned).resolves.toMatchObject({ code: 'CANCELLED' });
  await expect(rest).resolves.toEqual(identity);
  await expect(
    realtimeAccess(new AbortController().signal, 'fixture-1'),
  ).resolves.toBe('fixture-2');
  expect(
    sendMock.mock.calls.filter(([, config]) => config.url === '/auth/refresh'),
  ).toHaveLength(1);
});
