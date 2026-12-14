import { AppState, PermissionsAndroid, Platform } from 'react-native';
import { z } from 'zod';
import { publicConfig } from '../../config/publicConfig';
import { preferences } from '../../services/storage';
import { notificationApi } from './api';

function firebase() {
  try {
    const { getApps } =
      require('@react-native-firebase/app') as typeof import('@react-native-firebase/app');
    if (!getApps().length) return null;
    const api =
      require('@react-native-firebase/messaging') as typeof import('@react-native-firebase/messaging');
    return { api, messaging: api.getMessaging() };
  } catch {
    return null;
  }
}

const data = z.object({
  audience: z.enum(['CUSTOMER', 'COMPANY']),
  notificationId: z.string().regex(/^[a-f0-9]{24}$/),
});
function target(payload: unknown) {
  const parsed = data.safeParse(payload);
  return parsed.success && parsed.data.audience === publicConfig.audience
    ? parsed.data.notificationId
    : undefined;
}

export function configureBackgroundPush() {
  const instance = firebase();
  if (!instance) return;
  // The OS presents the generic alert. Private reads wait for an active session.
  instance.api.setBackgroundMessageHandler(instance.messaging, async () => {});
}

export function listenForPush(
  open: (id: string) => void,
  refresh: () => void,
  initialData?: unknown,
) {
  const initial = target(initialData);
  if (initial) open(initial);
  const instance = firebase();
  if (!instance) return () => {};
  let active = true;
  const opened = instance.api.onNotificationOpenedApp(
    instance.messaging,
    message => {
      const id = target(message.data);
      if (active && id) open(id);
    },
  );
  const received = instance.api.onMessage(instance.messaging, async message => {
    if (active && target(message.data)) refresh();
  });
  instance.api
    .getInitialNotification(instance.messaging)
    .then(message => {
      const id = target(message?.data);
      if (active && id && id !== initial) open(id);
    })
    .catch(() => {});
  return () => {
    active = false;
    opened();
    received();
  };
}

export type PushState = 'UNAVAILABLE' | 'OFF' | 'DENIED' | 'ON';
export async function pushState(): Promise<PushState> {
  const instance = firebase();
  if (!instance) return 'UNAVAILABLE';
  if (!(await preferences.pushEnabled())) return 'OFF';
  return (await allowed(instance, false)) ? 'ON' : 'DENIED';
}

async function allowed(
  instance: NonNullable<ReturnType<typeof firebase>>,
  request: boolean,
) {
  if (Platform.OS === 'android') {
    if (Number(Platform.Version) < 33) return true;
    const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (!request) return PermissionsAndroid.check(permission);
    return (
      (await PermissionsAndroid.request(permission)) ===
      PermissionsAndroid.RESULTS.GRANTED
    );
  }
  const status = request
    ? await instance.api.requestPermission(instance.messaging)
    : await instance.api.hasPermission(instance.messaging);
  return (
    status === instance.api.AuthorizationStatus.AUTHORIZED ||
    status === instance.api.AuthorizationStatus.PROVISIONAL
  );
}

async function bind(
  instance: NonNullable<ReturnType<typeof firebase>>,
  signal: AbortSignal,
) {
  if (Platform.OS === 'ios')
    await instance.api.registerDeviceForRemoteMessages(instance.messaging);
  if (signal.aborted || !(await preferences.pushEnabled())) return;
  await instance.api.setAutoInitEnabled(instance.messaging, true);
  const token = await instance.api.getToken(instance.messaging);
  if (!signal.aborted && (await preferences.pushEnabled()))
    await notificationApi.register(
      token,
      Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
      signal,
    );
}

export async function enablePush(signal: AbortSignal): Promise<PushState> {
  const instance = firebase();
  if (!instance) return 'UNAVAILABLE';
  const granted = await allowed(instance, true);
  if (signal.aborted) return 'OFF';
  await preferences.savePushEnabled(true);
  if (!granted) {
    await notificationApi.disable(signal);
    return 'DENIED';
  }
  try {
    await bind(instance, signal);
    return 'ON';
  } catch (error) {
    await preferences.savePushEnabled(false);
    await releasePushToken();
    throw error;
  }
}

export async function disablePush(signal: AbortSignal): Promise<void> {
  await preferences.savePushEnabled(false);
  try {
    await notificationApi.disable(signal);
  } finally {
    await releasePushToken();
  }
}

export async function releasePushToken() {
  const instance = firebase();
  if (!instance) return;
  await instance.api
    .setAutoInitEnabled(instance.messaging, false)
    .catch(() => {});
  await instance.api.deleteToken(instance.messaging).catch(() => {});
}

export function maintainPush(signal: AbortSignal) {
  const instance = firebase();
  if (!instance) return () => {};
  let work: Promise<void> | undefined;
  const reconcile = () => {
    if (work || signal.aborted) return;
    work = (async () => {
      if (!(await preferences.pushEnabled()) || signal.aborted) return;
      if (await allowed(instance, false)) await bind(instance, signal);
      else if (!signal.aborted) await notificationApi.disable(signal);
    })()
      .catch(() => {})
      .finally(() => {
        work = undefined;
      });
  };
  const token = instance.api.onTokenRefresh(instance.messaging, reconcile);
  const foreground = AppState.addEventListener('change', state => {
    if (state === 'active') reconcile();
  });
  reconcile();
  return () => {
    token();
    foreground.remove();
  };
}
