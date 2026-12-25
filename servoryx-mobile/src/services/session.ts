import { create } from 'zustand';
import { z } from 'zod';
import type { AxiosRequestConfig } from 'axios';
import { publicConfig } from '../config/publicConfig';
import {
  account,
  credentials,
  roleAudience,
  sessionResponse,
  type Account,
  type Credentials,
  type SessionResponse,
} from './authContracts';
import { preferences, secureSession } from './storage';
import { ApiError, send } from './http';
import { clearSessionScope, queryClient } from './queryClient';
import { closeChatPageCache, openChatPageCache } from './chatPageCache';

type SessionState =
  | { state: 'restoring' | 'signingOut' }
  | { state: 'guest'; notice?: string }
  | { state: 'restoreError'; code: string }
  | { state: 'clearError' }
  | { state: 'active'; accountId: string; role: Account['role'] };
export const useSession = create<{ session: SessionState; online: boolean }>(
  () => ({ session: { state: 'restoring' }, online: true }),
);
const publish = (session: SessionState) => useSession.setState({ session });
export const accountKey = (id: string) => ['account', id] as const;

let generation = 0;
let access: string | null = null;
let accessExpires = 0;
let saved: Credentials | null = null;
let scope = new AbortController();
let refreshFlight: Promise<void> | null = null;
let restoreFlight: Promise<void> | null = null;
let storageQueue: Promise<void> = Promise.resolve();

function enqueueStorage(work: () => Promise<void>) {
  const next = storageQueue.then(work);
  storageQueue = next.catch(() => undefined);
  return next;
}

function resetScope() {
  generation++;
  access = null;
  accessExpires = 0;
  saved = null;
  scope.abort();
  scope = new AbortController();
  clearSessionScope();
  return closeChatPageCache();
}
function assertCurrent(epoch: number) {
  if (epoch !== generation) throw new ApiError('CANCELLED');
}
function terminal(error: unknown) {
  return (
    error instanceof ApiError &&
    (error.status === 401 ||
      ['ACCOUNT_BLOCKED', 'AUDIENCE_MISMATCH'].includes(error.code))
  );
}
async function clearLocal(notice?: string) {
  const clearChats = resetScope();
  publish({ state: 'signingOut' });
  try {
    await Promise.all([enqueueStorage(() => secureSession.clear()), clearChats]);
    publish({ state: 'guest', notice });
  } catch {
    publish({ state: 'clearError' });
  }
}

async function accept(
  result: SessionResponse,
  epoch: number,
  restoreCache = false,
) {
  assertCurrent(epoch);
  if (roleAudience(result.account.role) !== publicConfig.audience)
    throw new ApiError('AUDIENCE_MISMATCH');
  const current = useSession.getState().session;
  if (
    current.state === 'active' &&
    (current.accountId !== result.account.id ||
      current.role !== result.account.role)
  )
    throw new ApiError('SESSION_INVALID', 401);
  const next = credentials.parse({
    refreshToken: result.refreshToken,
    installationId: result.installationId,
  });
  await enqueueStorage(async () => {
    assertCurrent(epoch);
    await secureSession.write(next);
  });
  assertCurrent(epoch);
  if (current.state !== 'active') {
    await openChatPageCache(
      result.account.id,
      result.account.role,
      next.installationId,
      restoreCache,
      scope.signal,
    );
    assertCurrent(epoch);
  }
  saved = next;
  access = result.accessToken;
  accessExpires = Date.parse(result.accessExpiresAt);
  if (current.state !== 'active')
    queryClient.setQueryData(accountKey(result.account.id), result.account);
  publish({
    state: 'active',
    accountId: result.account.id,
    role: result.account.role,
  });
  preferences.saveInstallation(next.installationId).catch(() => undefined);
}

function revoke(value: Credentials) {
  return send(z.undefined(), {
    method: 'POST',
    url: '/auth/logout',
    data: { ...value, audience: publicConfig.audience },
  });
}

function refresh() {
  if (refreshFlight) return refreshFlight;
  const epoch = generation;
  if (!saved) return Promise.reject(new ApiError('SESSION_INVALID', 401));
  const credential = saved;
  const flight = (async () => {
    try {
      const result = await send(sessionResponse, {
        method: 'POST',
        url: '/auth/refresh',
        data: { ...credential, audience: publicConfig.audience },
        signal: scope.signal,
      });
      try {
        await accept(result, epoch, true);
      } catch (error) {
        if (epoch === generation) {
          // A rotated token that cannot be persisted must not leave a usable server session.
          await revoke(resultCredentials(result)).catch(() => undefined);
          await clearLocal(
            'Secure storage could not save your session. Sign in again.',
          );
          throw new ApiError('STORAGE');
        }
        throw error;
      }
    } catch (error) {
      if (epoch === generation && terminal(error)) {
        const notice =
          error instanceof ApiError && error.code === 'ACCOUNT_BLOCKED'
            ? 'This account is blocked.'
            : 'Your session has ended. Sign in again.';
        await clearLocal(notice);
      }
      throw error;
    }
  })();
  refreshFlight = flight;
  const release = () => {
    if (refreshFlight === flight) refreshFlight = null;
  };
  flight.then(release, release);
  return flight;
}

function resultCredentials(result: SessionResponse): Credentials {
  return {
    refreshToken: result.refreshToken,
    installationId: result.installationId,
  };
}

export function restoreSession() {
  if (restoreFlight) return restoreFlight;
  const epoch = generation;
  publish({ state: 'restoring' });
  const flight = (async () => {
    try {
      const stored = await secureSession.read();
      assertCurrent(epoch);
      saved = stored;
      if (!saved) {
        closeChatPageCache().catch(() => undefined);
        publish({ state: 'guest' });
        return;
      }
      await refresh();
    } catch (error) {
      if (epoch === generation)
        publish({
          state: 'restoreError',
          code: error instanceof ApiError ? error.code : 'STORAGE',
        });
    }
  })();
  restoreFlight = flight;
  const release = () => {
    if (restoreFlight === flight) restoreFlight = null;
  };
  flight.then(release, release);
  return flight;
}

export async function startSession(form: {
  email: string;
  password: string;
  name?: string;
}) {
  const clearChats = resetScope();
  refreshFlight = null;
  const epoch = generation;
  await clearChats.catch(() => undefined);
  assertCurrent(epoch);
  const installation = await preferences.installation().catch(() => null);
  assertCurrent(epoch);
  const registration = form.name !== undefined;
  const result = await send(sessionResponse, {
    method: 'POST',
    url: registration ? '/auth/register' : '/auth/login',
    data: {
      ...form,
      audience: publicConfig.audience,
      installationId: z.uuid().safeParse(installation).data,
      ...(registration
        ? { role: publicConfig.audience === 'CUSTOMER' ? 'CUSTOMER' : 'OWNER' }
        : {}),
    },
    signal: scope.signal,
  });
  try {
    await accept(result, epoch);
  } catch (error) {
    await revoke(resultCredentials(result)).catch(() => undefined);
    if (epoch === generation)
      await clearLocal('Secure storage could not save your session.');
    throw error instanceof ApiError ? error : new ApiError('STORAGE');
  }
}

export async function signOut() {
  const credential = saved;
  const clearChats = resetScope();
  publish({ state: 'signingOut' });
  try {
    await Promise.all([enqueueStorage(() => secureSession.clear()), clearChats]);
  } catch {
    // Keep only the revocation credential in memory until the user retries cleanup.
    saved = credential;
    publish({ state: 'clearError' });
    return;
  }
  let notice: string | undefined;
  if (credential) {
    try {
      await revoke(credential);
    } catch {
      notice =
        'Signed out on this device. The server could not be reached to end the session.';
    }
  }
  publish({ state: 'guest', notice });
}

export async function authorized<T>(
  schema: z.ZodType<T>,
  config: AxiosRequestConfig,
) {
  const epoch = generation;
  if (!access || !saved) throw new ApiError('SESSION_INVALID', 401);
  if (accessExpires <= Date.now() + 1000) await refresh();
  assertCurrent(epoch);
  const sentToken = access;
  const request = { ...config, signal: config.signal ?? scope.signal };
  function check() {
    assertCurrent(epoch);
    if (config.signal?.aborted) throw new ApiError('CANCELLED');
  }
  async function perform() {
    check();
    const data = await send(schema, request, access ?? undefined);
    check();
    return data;
  }
  try {
    return await perform();
  } catch (error) {
    check();
    // A response from the old access token can arrive after another request
    // rotated it. Reuse the new access token instead of rotating a second time.
    if (
      error instanceof ApiError &&
      ['ACCESS_EXPIRED', 'SESSION_INVALID'].includes(error.code)
    ) {
      if (access === sentToken) await refresh();
      try {
        return await perform();
      } catch (retryError) {
        if (epoch === generation && terminal(retryError))
          await clearLocal('Your session has ended. Sign in again.');
        throw retryError;
      }
    }
    if (terminal(error))
      await clearLocal('This account is no longer available.');
    throw error;
  }
}

export async function realtimeAccess(signal: AbortSignal, rejected?: string) {
  const epoch = generation;
  if (signal.aborted) throw new ApiError('CANCELLED');
  if (!access || !saved) throw new ApiError('SESSION_INVALID', 401);
  if (accessExpires <= Date.now() + 1000 || access === rejected)
    await refresh();
  assertCurrent(epoch);
  if (signal.aborted) throw new ApiError('CANCELLED');
  if (!access) throw new ApiError('SESSION_INVALID', 401);
  return access;
}

export const currentAccount = (signal?: AbortSignal) =>
  authorized(account, { url: '/me', signal });
export const updateProfile = (name: string) =>
  authorized(account, { method: 'PATCH', url: '/me', data: { name } });
export const updateAccountPhoto = (assetId: string, signal: AbortSignal) =>
  authorized(account, { method: 'PUT', url: '/me/photo', data: { assetId }, signal });

export async function changeAccountPassword(
  currentPassword: string,
  newPassword: string,
) {
  const epoch = generation;
  await authorized(z.undefined(), {
    method: 'PUT',
    url: '/me/password',
    data: { currentPassword, newPassword },
  });
  assertCurrent(epoch);
  await clearLocal('Password updated. Sign in with your new password.');
}
