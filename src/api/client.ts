import { Platform } from 'react-native';
import { getBaseUrl } from '../config';
import { storage } from '../utils/storage';

export class ApiError extends Error {
  status: number; data: any;
  constructor(message: string, status = 0, data: any = {}) { super(message); this.status = status; this.data = data; this.name = 'ApiError'; }
}

let accessToken: string | null = null;
let refreshToken: string | null = null;
let onAuthLost: (() => void) | null = null;
let refreshing: Promise<boolean> | null = null;

export const tokens = {
  get access() { return accessToken; },
  async set(a: string, r?: string) {
    accessToken = a; await storage.set('access_token', a);
    if (r) { refreshToken = r; await storage.set('refresh_token', r); }
  },
  async load() {
    accessToken = await storage.get('access_token');
    refreshToken = await storage.get('refresh_token');
    return !!accessToken;
  },
  async clear() {
    accessToken = null; refreshToken = null;
    await storage.remove('access_token'); await storage.remove('refresh_token');
  },
  onAuthLost(fn: () => void) { onAuthLost = fn; },
};

const refresh = async (): Promise<boolean> => {
  if (!refreshToken) return false;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const res = await fetch(`${getBaseUrl()}/api/auth/refresh`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ refreshToken }),
        });
        const json = await res.json();
        if (!res.ok || !json.data?.accessToken) return false;
        await tokens.set(json.data.accessToken, json.data.refreshToken);
        return true;
      } catch { return false; } finally { setTimeout(() => { refreshing = null; }, 0); }
    })();
  }
  return refreshing;
};

type Opts = { body?: any; form?: FormData; query?: Record<string, any>; auth?: boolean; timeout?: number };

async function request<T = any>(method: string, path: string, opts: Opts = {}, retry = true): Promise<T> {
  const { body, form, query, auth = true, timeout = 20000 } = opts;
  const qs = query ? '?' + Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '').map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`).join('&') : '';
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (auth && accessToken) headers.Authorization = `Bearer ${accessToken}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeout);
  let res: Response;
  try {
    res = await fetch(`${getBaseUrl()}/api${path}${qs}`, { method, headers, body: form ?? (body !== undefined ? JSON.stringify(body) : undefined), signal: ctrl.signal });
  } catch (e: any) {
    throw new ApiError(e?.name === 'AbortError' ? 'The request timed out. Check your connection.' : `Can't reach the server at ${getBaseUrl()}. Is the backend running?`, 0);
  } finally { clearTimeout(timer); }

  let json: any = {};
  try { json = await res.json(); } catch { /* empty */ }

  if (res.status === 401 && auth && retry && !path.startsWith('/auth/') && (await refresh())) {
    return request<T>(method, path, opts, false);
  }
  if (!res.ok) {
    if (res.status === 401 && auth && !path.startsWith('/auth/')) onAuthLost?.();
    throw new ApiError(json.message || json.error || `Request failed (${res.status})`, res.status, json);
  }
  return (json.data !== undefined ? json.data : json) as T;
}

export const api = {
  get: <T = any>(p: string, query?: Record<string, any>) => request<T>('GET', p, { query }),
  post: <T = any>(p: string, body?: any, o: Opts = {}) => request<T>('POST', p, { body: body ?? {}, ...o }),
  patch: <T = any>(p: string, body?: any) => request<T>('PATCH', p, { body: body ?? {} }),
  del: <T = any>(p: string, body?: any) => request<T>('DELETE', p, { body }),
  upload: <T = any>(method: 'POST' | 'PATCH', p: string, form: FormData) => request<T>(method, p, { form, timeout: 60000 }),
};

/** Build a multipart field from an ImagePicker asset (works on native + web). */
export async function appendImage(form: FormData, field: string, asset: { uri: string; mimeType?: string | null; fileName?: string | null }) {
  const name = asset.fileName || `upload-${Date.now()}.jpg`;
  const type = asset.mimeType || 'image/jpeg';
  if (Platform.OS === 'web') {
    const blob = await (await fetch(asset.uri)).blob();
    form.append(field, blob, name);
  } else {
    form.append(field, { uri: asset.uri, name, type } as any);
  }
}
