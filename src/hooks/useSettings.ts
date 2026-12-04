import { useCallback, useState } from 'react';
import { api } from '../api/client';
import { useQuery } from './useQuery';
import { useToast } from '../components/Toast';
import { useTheme } from '../theme/ThemeContext';
import type { MiniUser, Settings } from '../api/types';

export function useSettings() {
  const toast = useToast();
  const { setPref } = useTheme();
  const q = useQuery(() => api.get<{ settings: Settings; twoFAEnabled: boolean; hasPin: boolean; blocked: MiniUser[] }>('/settings'));
  const [saving, setSaving] = useState(false);

  /** Optimistic patch; rolls back on failure */
  const update = useCallback(async (patch: any, apply: (s: Settings) => Settings) => {
    const prev = q.data; if (!prev) return;
    q.setData({ ...prev, settings: apply(prev.settings) });
    setSaving(true);
    try { const r = await api.patch<{ settings: Settings }>('/settings', patch); q.setData({ ...prev, settings: r.settings }); if (patch.theme) setPref(patch.theme); }
    catch (e: any) { q.setData(prev); toast.show({ title: "Couldn't save", message: e.message, type: 'error' }); } finally { setSaving(false); }
  }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps

  return { ...q, update, saving };
}
