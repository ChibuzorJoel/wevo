import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from 'expo-router';

/** Tiny data hook: loads on mount + on screen focus, supports pull-to-refresh, ignores stale responses. */
export function useQuery<T>(fn: () => Promise<T>, deps: any[] = [], opts: { focus?: boolean } = { focus: true }) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);
  const fnRef = useRef(fn); fnRef.current = fn;

  const load = useCallback(async (mode: 'initial' | 'pull' | 'silent' = 'silent') => {
    const id = ++seq.current;
    if (mode === 'pull') setRefreshing(true);
    try {
      const r = await fnRef.current();
      if (id === seq.current) { setData(r); setError(null); }
    } catch (e: any) {
      if (id === seq.current) setError(e?.message || 'Something went wrong');
    } finally {
      if (id === seq.current) { setLoading(false); setRefreshing(false); }
    }
  }, []);

  useEffect(() => { setLoading(true); load('initial'); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useFocusEffect(useCallback(() => { if (opts.focus !== false) load('silent'); }, [load, opts.focus]));

  return { data, setData, error, loading, refreshing, reload: () => load('silent'), refresh: () => load('pull') };
}
