import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { storage } from './utils/storage';

export const APP_NAME = 'Wevo';
export const TAGLINE = 'Play. Stake. Win.';

/**
 * Where is the backend?
 *  1. EXPO_PUBLIC_API_URL (set in .env)            e.g. https://api.yourdomain.com
 *  2. a URL saved from the in-app "Server settings" sheet
 *  3. auto-detect: the same machine that serves the Expo dev bundle, port 5000
 */
const guess = (): string => {
  const host = (Constants.expoConfig as any)?.hostUri?.split(':')[0] as string | undefined;
  if (Platform.OS === 'web' && typeof window !== 'undefined') return `http://${window.location.hostname}:5000`;
  if (host) return `http://${host}:5000`;
  if (Platform.OS === 'android') return 'http://10.0.2.2:5000';
  return 'http://localhost:5000';
};

let base = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '') || guess();
export const getBaseUrl = () => base;
export const defaultBaseUrl = () => (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '') || guess();

export const loadSavedBaseUrl = async () => {
  const saved = await storage.get('api_url');
  if (saved) base = saved.replace(/\/+$/, '');
  return base;
};
export const setBaseUrl = async (url: string) => {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) { await storage.remove('api_url'); base = defaultBaseUrl(); return base; }
  base = clean; await storage.set('api_url', clean); return base;
};

/** `/uploads/x.png` → `http://host:5000/uploads/x.png` */
export const assetUrl = (p?: string | null) => {
  if (!p) return undefined;
  if (/^(https?:|file:|data:|blob:|content:)/i.test(p)) return p;
  return `${base}${p.startsWith('/') ? '' : '/'}${p}`;
};
