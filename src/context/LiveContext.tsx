// Socket.io connection + live counters (unread chats / notifications) shared by the whole app.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { router } from 'expo-router';
import { api, tokens } from '../api/client';
import { getBaseUrl } from '../config';
import { useAuth } from './AuthContext';
import { useToast } from '../components/Toast';
import type { Conversation, Notif } from '../api/types';

type Handler = (payload: any) => void;
interface Ctx {
  socket: Socket | null; connected: boolean; unreadNotifs: number; unreadChats: number;
  refreshCounts: () => void; setUnreadNotifs: (n: number) => void;
  subscribe: (event: string, fn: Handler) => () => void;
}
const LiveCtx = createContext<Ctx | undefined>(undefined);

export function LiveProvider({ children }: { children: React.ReactNode }) {
  const { user, patchUser } = useAuth();
  const toast = useToast();
  const [connected, setConnected] = useState(false);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [unreadChats, setUnreadChats] = useState(0);
  const sock = useRef<Socket | null>(null);
  const listeners = useRef<Map<string, Set<Handler>>>(new Map());
  const userId = user?.id;

  const refreshCounts = useCallback(async () => {
    try {
      const [n, c] = await Promise.all([
        api.get<{ unreadCount: number }>('/notifications/unread-count'),
        api.get<{ conversations: Conversation[] }>('/conversations'),
      ]);
      setUnreadNotifs(n.unreadCount);
      setUnreadChats(c.conversations.reduce((s, x) => s + (x.unread || 0), 0));
    } catch { /* offline */ }
  }, []);

  const emitLocal = (event: string, payload: any) => listeners.current.get(event)?.forEach((fn) => fn(payload));

  useEffect(() => {
    if (!userId) { sock.current?.disconnect(); sock.current = null; setConnected(false); setUnreadChats(0); setUnreadNotifs(0); return; }
    refreshCounts();
    const s = io(getBaseUrl(), { auth: (cb) => cb({ token: tokens.access }), transports: ['websocket'], reconnectionDelayMax: 8000 });
    sock.current = s;
    s.on('connect', () => { setConnected(true); refreshCounts(); });
    s.on('disconnect', () => setConnected(false));
    s.on('connect_error', async (err) => { if (/token/i.test(err.message)) { try { await api.get('/profile/me'); s.connect(); } catch { /* signed out */ } } });

    s.on('notification', (n: Notif) => {
      setUnreadNotifs((x) => x + 1);
      emitLocal('notification', n);
      toast.show({
        title: n.title, message: n.body, type: 'info',
        onPress: () => (n.data?.conversationId ? router.push(`/chat/${n.data.conversationId}`) : router.push('/(tabs)/notifications')),
      });
    });
    s.on('conversation:update', (p) => { refreshCounts(); emitLocal('conversation:update', p); });
    s.on('wallet:update', (p) => { patchUser({ coinBalance: p.coinBalance }); emitLocal('wallet:update', p); });
    s.on('wallet:refresh', () => { emitLocal('wallet:refresh', {}); });
    ['message:new', 'message:update', 'game:update', 'player:ready', 'player:unready', 'typing:start', 'typing:stop', 'server:event', 'server:member'].forEach((e) =>
      s.on(e, (p) => emitLocal(e, p)));

    return () => { s.removeAllListeners(); s.disconnect(); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [userId]);

  const subscribe = useCallback((event: string, fn: Handler) => {
    if (!listeners.current.has(event)) listeners.current.set(event, new Set());
    listeners.current.get(event)!.add(fn);
    return () => { listeners.current.get(event)?.delete(fn); };
  }, []);

  return (
    <LiveCtx.Provider value={{ socket: sock.current, connected, unreadNotifs, unreadChats, refreshCounts, setUnreadNotifs, subscribe }}>
      {children}
    </LiveCtx.Provider>
  );
}

export const useLive = () => {
  const c = useContext(LiveCtx);
  if (!c) throw new Error('useLive must be used within LiveProvider');
  return c;
};

/** subscribe to a socket event for the lifetime of a component */
export const useLiveEvent = (event: string, fn: Handler) => {
  const { subscribe } = useLive();
  const ref = useRef(fn); ref.current = fn;
  useEffect(() => subscribe(event, (p) => ref.current(p)), [event, subscribe]);
};
