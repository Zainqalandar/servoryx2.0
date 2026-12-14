import Config from 'react-native-config';
import { Platform } from 'react-native';

export type Audience = 'CUSTOMER' | 'COMPANY';
const audience = Config.APP_AUDIENCE || 'CUSTOMER';
const origin =
  Config.API_ORIGIN ||
  (__DEV__
    ? Platform.OS === 'android'
      ? 'http://10.0.2.2:3000'
      : 'http://localhost:3000'
    : '');
const validAudience = audience === 'CUSTOMER' || audience === 'COMPANY';
const validOrigin =
  /^https?:\/\/(?:[a-z\d](?:[a-z\d.-]*[a-z\d])?|\[[a-f\d:]+\])(?::\d{1,5})?$/i.test(
    origin,
  ) &&
  (__DEV__ || origin.startsWith('https://'));
const links = Config.APP_LINK_ORIGIN || '';
const validLinks =
  !links || /^https:\/\/[a-z\d-]+(?:\.[a-z\d-]+)+$/.test(links);
export const publicConfig = {
  audience: (validAudience ? audience : 'CUSTOMER') as Audience,
  apiOrigin: validOrigin ? origin : '',
  linkOrigin: validLinks ? links : '',
  mapsAvailable:
    Platform.OS === 'ios' ||
    (Platform.OS === 'android' && Boolean(Config.ANDROID_MAPS_API_KEY?.trim())),
  error:
    validAudience && validOrigin && validLinks
      ? null
      : 'This build needs a valid API origin and app audience.',
};
