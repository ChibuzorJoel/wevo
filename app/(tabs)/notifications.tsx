import React, { useMemo, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { IconButton, TabHeader } from '../../src/components/Header';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Press } from '../../src/components/Press';
import { Reveal, Skeleton } from '../../src/components/Motion';
import { EmptyState, ErrorState } from '../../src/components/EmptyState';
import { OfferSheet } from '../../src/components/OfferSheet';
import { ActionSheet } from '../../src/components/Dialogs';
import { useToast } from '../../src/components/Toast';
import { api } from '../../src/api/client';
import { challengeUser } from '../../src/api/actions';
import { useAuth } from '../../src/context/AuthContext';
import { useLive, useLiveEvent } from '../../src/context/LiveContext';
import { useQuery } from '../../src/hooks/useQuery';
import { useTheme } from '../../src/theme/ThemeContext';
import { dayLabel, timeAgo } from '../../src/utils/format';
import type { Notif } from '../../src/api/types';

const GROUPS = [
  { id: 'all', label: 'All', icon: 'apps' }, { id: 'match', label: 'Matches', icon: 'flash' }, { id: 'coin', label: 'Coins', icon: 'cash' },
  { id: 'social', label: 'Social', icon: 'heart' }, { id: 'event', label: 'Events', icon: 'calendar' }, { id: 'result', label: 'Results', icon: 'trophy' },
] as const;

const META: Record<string, { icon: keyof typeof Ionicons.glyphMap; color: 'primary' | 'success' | 'warning' | 'danger' | 'info' }> = {
  MATCH_INVITE: { icon: 'flash', color: 'warning' }, PLAYER_READY: { icon: 'radio-button-on', color: 'success' }, COIN_RECEIVED: { icon: 'cash', color: 'warning' },
  COMMENT: { icon: 'chatbubble', color: 'info' }, LIKE: { icon: 'heart', color: 'danger' }, FOLLOW: { icon: 'person-add', color: 'primary' }, SHARE: { icon: 'arrow-redo', color: 'info' },
  SERVER_EVENT: { icon: 'calendar', color: 'warning' }, GAME_RESULT: { icon: 'trophy', color: 'success' }, MODERATION: { icon: 'shield-checkmark', color: 'primary' }, SYSTEM: { icon: 'information-circle', color: 'info' },
};

export default function NotificationsTab() {
  const { colors } = useTheme();
  const toast = useToast();
  const { refreshUser } = useAuth();
  const { unreadNotifs, setUnreadNotifs, refreshCounts } = useLive();
  const [group, setGroup] = useState<string>('all');
  const [challenge, setChallenge] = useState<Notif | null>(null);
  const [menu, setMenu] = useState<Notif | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});

  const q = useQuery(() => api.get<{ notifications: Notif[]; unreadCount: number }>('/notifications/fetch', { group: group === 'all' ? undefined : group, limit: 60 }).then((r) => { setUnreadNotifs(r.unreadCount); return r; }), [group]);
  useLiveEvent('notification', () => q.reload());

  const items = q.data?.notifications || [];
  const sections = useMemo(() => {
    const m = new Map<string, Notif[]>();
    items.forEach((n) => { const k = dayLabel(n.createdAt); m.set(k, [...(m.get(k) || []), n]); });
    return [...m.entries()];
  }, [items]);

  const markRead = async (n: Notif) => {
    if (n.isRead) return;
    q.setData(q.data && { ...q.data, notifications: q.data.notifications.map((x) => (x.id === n.id ? { ...x, isRead: true } : x)) });
    setUnreadNotifs(Math.max(0, unreadNotifs - 1));
    api.patch(`/notifications/${n.id}/read`).catch(() => {});
  };
  const open = (n: Notif) => {
    markRead(n);
    if (n.data?.conversationId) router.push(`/chat/${n.data.conversationId}`);
    else if (n.type === 'FOLLOW' && n.data?.fromUserId) router.push(`/user/${n.data.fromUserId}`);
    else if (['LIKE', 'COMMENT', 'SHARE'].includes(n.type)) router.push('/(tabs)/profile');
    else if (n.type === 'COIN_RECEIVED') router.push('/wallet');
    else if (n.type === 'SERVER_EVENT' && n.data?.serverId) router.push(`/server/${n.data.serverId}`);
    else if (n.type === 'PLAYER_READY' && n.data?.serverId) router.push(`/server/${n.data.serverId}`);
  };
  const respondInvite = async (n: Notif, accept: boolean) => {
    try {
      if (accept) { const r = await api.post<{ conversationId: string }>(`/game/${n.data.gameId}/accept`); refreshUser(); markRead(n); router.push(`/chat/${r.conversationId}`); }
      else { await api.post(`/game/${n.data.gameId}/decline`); markRead(n); setDone((d) => ({ ...d, [n.id]: 'Declined' })); }
    } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); setDone((d) => ({ ...d, [n.id]: 'No longer available' })); }
  };
  const markAll = async () => { try { await api.patch('/notifications/read-all'); setUnreadNotifs(0); q.reload(); } catch { /* ignore */ } };

  const tone = (c: string) => (c === 'primary' ? colors.primaryLight : (colors as any)[c]);

  return (
    <Screen tabBar refreshing={q.refreshing} onRefresh={() => { q.refresh(); refreshCounts(); }}>
      <TabHeader title="Alerts" subtitle={unreadNotifs ? `${unreadNotifs} unread` : "You're all caught up"} right={<>
        <IconButton name="checkmark-done" onPress={markAll} />
        <IconButton name="options-outline" onPress={() => router.push('/settings/notifications')} />
      </>} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
        {GROUPS.map((g) => <Chip key={g.id} label={g.label} icon={g.icon as any} active={group === g.id} onPress={() => setGroup(g.id)} />)}
      </ScrollView>

      {q.loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} height={76} radius={20} style={{ marginBottom: 10 }} />)
        : q.error ? <ErrorState message={q.error} onRetry={q.reload} />
        : !items.length ? <EmptyState icon="notifications-off" title="Nothing here yet" message="Match invites, ready alerts, coin activity and results will appear here." />
        : sections.map(([day, list]) => (
          <View key={day}>
            <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '800', letterSpacing: 1, marginTop: 12, marginBottom: 8 }}>{day.toUpperCase()}</Text>
            {list.map((n, i) => {
              const m = META[n.type] || META.SYSTEM; const c = tone(m.color);
              const needsAction = n.type === 'MATCH_INVITE' && n.data?.actionRequired && n.data?.gameId && !n.data?.conversationId && !n.isRead && !done[n.id];
              const canChallenge = n.type === 'PLAYER_READY' && n.data?.fromUserId && !n.isRead;
              return (
                <Reveal key={n.id} index={i}>
                  <Card onPress={() => open(n)} style={{ marginBottom: 10, borderColor: n.isRead ? colors.border : c + '66' }} padded={false}>
                    <View style={{ padding: 12, flexDirection: 'row', gap: 12 }}>
                      <View style={{ width: 44, height: 44, borderRadius: 15, backgroundColor: c + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={m.icon} size={21} color={c} /></View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <Text numberOfLines={1} style={{ color: colors.text, fontWeight: n.isRead ? '600' : '800', fontSize: 15, flex: 1 }}>{n.title}</Text>
                          <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{timeAgo(n.createdAt)}</Text>
                          {!n.isRead && <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primaryLight }} />}
                        </View>
                        <Text style={{ color: colors.textSecondary, fontSize: 13.5, marginTop: 3, lineHeight: 19 }}>{n.body}</Text>
                        {needsAction && (
                          <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                            <View style={{ flex: 1 }}><Button title="Decline" size="sm" variant="secondary" onPress={() => respondInvite(n, false)} /></View>
                            <View style={{ flex: 1 }}><Button title="Accept" size="sm" variant="success" icon="checkmark" onPress={() => respondInvite(n, true)} /></View>
                          </View>
                        )}
                        {canChallenge && <View style={{ marginTop: 10, width: 130 }}><Button title="Challenge" size="sm" icon="flash" onPress={() => setChallenge(n)} /></View>}
                        {done[n.id] && <Text style={{ color: colors.textTertiary, fontSize: 12.5, marginTop: 8, fontWeight: '700' }}>{done[n.id]}</Text>}
                      </View>
                      <Press haptic={false} onPress={() => setMenu(n)} style={{ padding: 2 }}><Ionicons name="ellipsis-vertical" size={16} color={colors.textTertiary} /></Press>
                    </View>
                  </Card>
                </Reveal>
              );
            })}
          </View>
        ))}

      <OfferSheet visible={!!challenge} onClose={() => setChallenge(null)} defaultAmount={challenge?.data?.stake || undefined}
        onSubmit={async (o) => { const cid = await challengeUser(challenge!.data.fromUserId, o); markRead(challenge!); router.push(`/chat/${cid}`); }} />
      <ActionSheet visible={!!menu} onClose={() => setMenu(null)} actions={[
        ...(menu && !menu.isRead ? [{ label: 'Mark as read', icon: 'checkmark' as const, onPress: () => markRead(menu) }] : []),
        { label: 'Delete', icon: 'trash-outline', danger: true, onPress: async () => { await api.del(`/notifications/${menu!.id}`).catch(() => {}); q.reload(); refreshCounts(); } },
      ]} />
    </Screen>
  );
}
