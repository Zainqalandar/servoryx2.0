import {
  AuthorizationStatus,
  getInitialNotification,
  onMessage,
  onNotificationOpenedApp,
  requestPermission,
} from '@react-native-firebase/messaging';
import { listenForPush, enablePush } from '../src/features/notifications/push';
import { notificationApi } from '../src/features/notifications/api';
import { preferences } from '../src/services/storage';

jest.mock('@react-native-firebase/app', () => ({ getApps: () => [{}] }));
jest.mock('@react-native-firebase/messaging', () => ({
  AuthorizationStatus: { DENIED: 0, AUTHORIZED: 1, PROVISIONAL: 2 },
  getMessaging: () => ({}),
  onMessage: jest.fn(),
  onNotificationOpenedApp: jest.fn(),
  getInitialNotification: jest.fn(),
  requestPermission: jest.fn(),
}));
jest.mock('../src/features/notifications/api', () => ({
  notificationApi: { disable: jest.fn(), register: jest.fn() },
}));

test('routes a cold or background tap once, filters the audience, and refreshes only for matching foreground alerts', async () => {
  const first = { audience: 'CUSTOMER', notificationId: 'a'.repeat(24) };
  const second = { audience: 'CUSTOMER', notificationId: 'b'.repeat(24) };
  const wrong = { ...second, audience: 'COMPANY' };
  const opened = jest.fn();
  const refresh = jest.fn();
  const removeOpen = jest.fn();
  const removeReceive = jest.fn();
  jest.mocked(onNotificationOpenedApp).mockReturnValue(removeOpen);
  jest.mocked(onMessage).mockReturnValue(removeReceive);
  jest.mocked(getInitialNotification).mockResolvedValue({ data: first });

  const stop = listenForPush(opened, refresh, first);
  await Promise.resolve();
  expect(opened.mock.calls).toEqual([[first.notificationId]]);
  const tap = jest.mocked(onNotificationOpenedApp).mock.calls[0][1];
  const receive = jest.mocked(onMessage).mock.calls[0][1];
  tap({ data: wrong });
  tap({ data: second });
  await receive({ data: wrong });
  await receive({ data: first });
  expect(opened.mock.calls).toEqual([
    [first.notificationId],
    [second.notificationId],
  ]);
  expect(refresh).toHaveBeenCalledTimes(1);

  stop();
  tap({ data: first });
  await receive({ data: first });
  expect(opened).toHaveBeenCalledTimes(2);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(removeOpen).toHaveBeenCalled();
  expect(removeReceive).toHaveBeenCalled();
});

test('a denied OS prompt disables an existing binding and never registers a token', async () => {
  jest.mocked(requestPermission).mockResolvedValue(AuthorizationStatus.DENIED);
  const savePreference = jest
    .spyOn(preferences, 'savePushEnabled')
    .mockResolvedValue();
  const { signal } = new AbortController();
  expect(await enablePush(signal)).toBe('DENIED');
  expect(notificationApi.disable).toHaveBeenCalledWith(signal);
  expect(notificationApi.register).not.toHaveBeenCalled();
  savePreference.mockRestore();
});
