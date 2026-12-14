import { applicationDefault, getApps, initializeApp } from 'firebase-admin/app';
import { getMessaging } from 'firebase-admin/messaging';
import type { Environment } from '../configs/environment';

export type DeviceAlert = {
  token: string;
  audience: 'CUSTOMER' | 'COMPANY';
  notificationId: string;
};
export type PushProvider = (
  alert: DeviceAlert,
) => Promise<'SENT' | 'UNREGISTERED'>;

export function createPushProvider(config: Environment): PushProvider | null {
  if (!config.FCM_PROJECT_ID) return null;
  const name = 'servoryx-push-' + config.FCM_PROJECT_ID;
  const app =
    getApps().find(candidate => candidate.name === name) ??
    initializeApp(
      {
        projectId: config.FCM_PROJECT_ID,
        credential: applicationDefault(),
      },
      name,
    );
  const messaging = getMessaging(app);
  return async ({ token, audience, notificationId }) => {
    try {
      await messaging.send({
        token,
        notification: { title: 'Servoryx', body: 'You have a new update.' },
        data: { notificationId, audience },
        android: { ttl: 5 * 60 * 1000, notification: { tag: notificationId } },
        apns: {
          headers: {
            'apns-collapse-id': notificationId,
            'apns-expiration': String(Math.floor(Date.now() / 1000) + 300),
          },
        },
      });
      return 'SENT';
    } catch (error) {
      if (
        error &&
        typeof error === 'object' &&
        'code' in error &&
        [
          'messaging/registration-token-not-registered',
          'messaging/invalid-registration-token',
        ].includes(String(error.code))
      )
        return 'UNREGISTERED';
      throw new Error('PUSH_PROVIDER_UNAVAILABLE');
    }
  };
}
