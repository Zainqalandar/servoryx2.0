import * as Keychain from 'react-native-keychain';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { credentials, type Credentials } from './authContracts';
import { publicConfig } from '../config/publicConfig';
import type { ThemeMode } from '../theme/ThemeProvider';

const identity = `servoryx.${publicConfig.audience}.${publicConfig.apiOrigin}`;
const service = `${identity}.session.v1`;
const chatService = `${identity}.recent-chats.v1`;
const installationKey = `${identity}.installation`;
const themeKey = 'servoryx.theme';
export const secureSession = {
  async read(): Promise<Credentials | null> {
    const entry = await Keychain.getGenericPassword({ service });
    return entry ? credentials.parse(JSON.parse(entry.password)) : null;
  },
  async write(value: Credentials) {
    const saved = await Keychain.setGenericPassword(
      'refresh',
      JSON.stringify(value),
      {
        service,
        accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      },
    );
    if (!saved) throw new Error('Secure storage unavailable.');
  },
  async clear() {
    const removed = await Keychain.resetGenericPassword({ service });
    if (!removed && (await Keychain.getGenericPassword({ service })))
      throw new Error('Secure storage unavailable.');
  },
};
export const secureChatPages = {
  async read() {
    const entry = await Keychain.getGenericPassword({ service: chatService });
    return entry ? entry.password : null;
  },
  async write(value: string) {
    const saved = await Keychain.setGenericPassword('chat-cache', value, {
      service: chatService,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
      securityLevel: Keychain.SECURITY_LEVEL.SECURE_SOFTWARE,
      storage: Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH,
    });
    if (!saved) throw new Error('Secure chat storage unavailable.');
  },
  async clear() {
    const removed = await Keychain.resetGenericPassword({ service: chatService });
    if (!removed && (await Keychain.getGenericPassword({ service: chatService })))
      throw new Error('Secure chat storage unavailable.');
  },
};
export const preferences = {
  pushEnabled: async () =>
    (await AsyncStorage.getItem(identity + '.push-enabled')) === 'true',
  savePushEnabled: (enabled: boolean) =>
    AsyncStorage.setItem(identity + '.push-enabled', String(enabled)),
  installation: () => AsyncStorage.getItem(installationKey),
  saveInstallation: (id: string) => AsyncStorage.setItem(installationKey, id),
  async theme(): Promise<ThemeMode | null> {
    const value = await AsyncStorage.getItem(themeKey);
    return value === 'light' || value === 'dark' ? value : null;
  },
  saveTheme: (mode: ThemeMode) => AsyncStorage.setItem(themeKey, mode),
  exploreLocation: (accountId: string) =>
    AsyncStorage.getItem(`${identity}.explore-location.v1.${accountId}`),
  saveExploreLocation: (accountId: string, value: string) =>
    AsyncStorage.setItem(`${identity}.explore-location.v1.${accountId}`, value),
};
