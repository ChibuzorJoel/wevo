import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

/** Secure on device, localStorage on web. Never throws. */
export const storage = {
  async get(key: string): Promise<string | null> {
    try {
      if (Platform.OS === 'web') return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
      return await SecureStore.getItemAsync(key);
    } catch { return null; }
  },
  async set(key: string, value: string) {
    try {
      if (Platform.OS === 'web') { localStorage.setItem(key, value); return; }
      await SecureStore.setItemAsync(key, value);
    } catch { /* ignore */ }
  },
  async remove(key: string) {
    try {
      if (Platform.OS === 'web') { localStorage.removeItem(key); return; }
      await SecureStore.deleteItemAsync(key);
    } catch { /* ignore */ }
  },
};
