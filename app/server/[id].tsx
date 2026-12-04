import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '../../src/components/Screen';
import { Header, IconButton, SectionTitle } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Pill } from '../../src/components/Chip';
import { Input } from '../../src/components/Input';
import { Press } from '../../src/components/Press';
import { Reveal, Skeleton } from '../../src/components/Motion';
import { ErrorState } from '../../src/components/EmptyState';
import { Sheet } from '../../src/components/Sheet';
import { Confirm, ActionSheet } from '../../src/components/Dialogs';
import { OfferSheet } from '../../src/components/OfferSheet';
import { useToast } from '../../src/components/Toast';
import { api } from '../../src/api/client';
import { challengeUser } from '../../src/api/actions';
import { useAuth } from '../../src/context/AuthContext';
import { useQuery } from '../../src/hooks/useQuery';
import { useTheme } from '../../src/theme/ThemeContext';
import { dateTime, gameIcon, gameLabel } from '../../src/utils/format';
import type { MiniUser, ServerT } from '../../src/api/types';

interface Member extends MiniUser { isReady: boolean; isOwner: boolean }

export default function ServerDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user, refreshUser } = useAuth();
  const toast = useToast();
  const [confirm, setConfirm] = useState<'leave' | 'delete' | null>(null);
  const [eventSheet, setEventSheet] = useState(false);
  const [pick, setPick] = useState<Member | null>(null);
  const [challenge, setChallenge] = useState<Member | null>(null);
  const [kick, setKick] = useState<Member | null>(null);

  const srv = useQuery(async () => (await api.get<{ server: ServerT }>(`/server/${id}`)).server, [id]);
  const members = useQuery(async () => (await api.get<{ members: Member[] }>(`/server/${id}/members`)).members, [id]);
  const s = srv.data;
  const reload = () => { srv.reload(); members.reload(); };

  const act = async (fn: () => Promise<any>, ok: string, after?: () => void) => {
    try { await fn(); toast.show({ title: ok, type: 'success' }); after?.(); } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); }
    setConfirm(null);
  };

  if (srv.loading) return <Screen header={<Header title="Server" />}><Skeleton height={180} radius={24} /></Screen>;
  if (srv.error || !s) return <Screen header={<Header title="Server" />}><ErrorState message={srv.error || 'Server not found'} onRetry={srv.reload} /></Screen>;

  return (
    <Screen header={<Header title={s.name} subtitle={gameLabel(s.gameType)} right={s.isOwner ? <IconButton name="trash-outline" tone={colors.danger} onPress={() => setConfirm('delete')} /> : undefined} />} refreshing={srv.refreshing} onRefresh={() => { srv.refresh(); members.reload(); }}>
      <Reveal>
        <Card gradient glowing>
          <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center' }}>
            <LinearGradient colors={colors.gradientPrimary} style={{ width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={gameIcon(s.gameType)} size={30} color="#fff" /></LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 20, fontWeight: '900' }}>{s.name}</Text>
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
                <Pill label={s.isPublic ? 'PUBLIC' : 'PRIVATE'} icon={s.isPublic ? 'earth' : 'lock-closed'} tone="muted" />
                <Pill label={`${s.memberCount}/${s.maxPlayers} PLAYERS`} icon="people" tone="primary" />
                {s.liveGames > 0 && <Pill label={`${s.liveGames} LIVE`} tone="warning" icon="flash" />}
              </View>
            </View>
          </View>
          {!!s.description && <Text style={{ color: colors.textSecondary, marginTop: 14, lineHeight: 21, fontSize: 14.5 }}>{s.description}</Text>}
          <View style={{ marginTop: 16 }}>
            {s.isMember
              ? !s.isOwner && <Button title="Leave server" variant="secondary" icon="exit-outline" onPress={() => setConfirm('leave')} />
              : <Button title="Join server" icon="enter-outline" disabled={s.isFull} onPress={() => act(() => api.post('/server/join', { serverId: s.id }), `Joined ${s.name}`, reload)} />}
          </View>
        </Card>
      </Reveal>

      {s.isOwner && s.inviteCode && (
        <Reveal index={1}>
          <Card style={{ marginTop: 12 }} onPress={async () => { await Clipboard.setStringAsync(s.inviteCode!); toast.show({ title: 'Invite code copied', message: s.inviteCode, type: 'success' }); }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <Ionicons name="key" size={22} color={colors.warning} />
              <View style={{ flex: 1 }}><Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700' }}>INVITE CODE</Text><Text style={{ color: colors.text, fontSize: 20, fontWeight: '900', letterSpacing: 3 }}>{s.inviteCode}</Text></View>
              <Ionicons name="copy-outline" size={20} color={colors.primaryLight} />
            </View>
          </Card>
        </Reveal>
      )}

      <SectionTitle title="Events" action={s.isOwner ? 'Schedule' : undefined} onAction={() => setEventSheet(true)} />
      {!s.upcomingEvents?.length ? <Text style={{ color: colors.textTertiary }}>No upcoming events.</Text> : s.upcomingEvents.map((e) => (
        <Card key={e.id} style={{ marginBottom: 10 }} padded={false}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
            <View style={{ width: 46, height: 46, borderRadius: 15, backgroundColor: colors.warning + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="calendar" size={21} color={colors.warning} /></View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{e.title}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>{dateTime(e.scheduledAt)}</Text>
              <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{e.attendeeCount} going · {e.entryFee ? `${e.entryFee} coin entry` : 'free'}</Text>
            </View>
            {s.isMember && (e.registered ? <Pill label="GOING" tone="success" icon="checkmark" /> : <View style={{ width: 90 }}><Button title="Register" size="sm" variant="soft" onPress={() => act(() => api.post(`/server/${s.id}/events/${e.id}/register`), 'Registered ✅', () => { reload(); refreshUser(); })} /></View>)}
          </View>
        </Card>
      ))}

      <SectionTitle title={`Players (${s.memberCount})`} />
      {members.loading ? <Skeleton height={60} radius={16} /> : (members.data || []).map((m, i) => (
        <Reveal key={m.id} index={i}>
          <Press onPress={() => (m.id === user?.id ? router.push('/(tabs)/profile') : setPick(m))} scaleTo={0.985} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
            <Avatar name={m.username} uri={m.photoUrl} size={44} ready={m.isReady} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>{m.username}{m.id === user?.id ? ' (you)' : ''}</Text>
              <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{m.wins ?? 0}W · {m.losses ?? 0}L</Text>
            </View>
            {m.isOwner && <Pill label="OWNER" tone="warning" icon="star" />}
            {m.isReady && <Pill label="READY" tone="success" icon="flash" />}
          </Press>
        </Reveal>
      ))}

      <ActionSheet visible={!!pick} onClose={() => setPick(null)} title={pick?.username} actions={[
        { label: 'Challenge to a match', icon: 'flash', onPress: () => setChallenge(pick) },
        { label: 'View profile', icon: 'person', onPress: () => router.push(`/user/${pick!.id}`) },
        ...(s.isOwner && pick && !pick.isOwner ? [{ label: 'Remove from server', icon: 'person-remove' as const, danger: true, onPress: () => setKick(pick) }] : []),
      ]} />
      <OfferSheet visible={!!challenge} onClose={() => setChallenge(null)} opponent={challenge?.username} defaultGame={s.gameType} onSubmit={async (o) => { const cid = await challengeUser(challenge!.id, o); router.push(`/chat/${cid}`); }} />
      <Confirm visible={confirm === 'leave'} onClose={() => setConfirm(null)} title="Leave this server?" message="You'll stop receiving ready alerts from its players." confirmLabel="Leave" danger onConfirm={() => act(() => api.del(`/server/${s.id}/leave`), 'Left server', () => router.back())} />
      <Confirm visible={confirm === 'delete'} onClose={() => setConfirm(null)} title="Delete this server?" message="This permanently removes the server for everyone." confirmLabel="Delete server" danger onConfirm={() => act(() => api.del(`/server/${s.id}`), 'Server deleted', () => router.back())} />
      <Confirm visible={!!kick} onClose={() => setKick(null)} title={`Remove ${kick?.username}?`} message="They can rejoin unless you ban them." confirmLabel="Remove" danger onConfirm={() => act(() => api.del(`/server/${s.id}/members/${kick!.id}`), 'Player removed', () => { setKick(null); reload(); })} />
      <EventSheet visible={eventSheet} onClose={() => setEventSheet(false)} serverId={s.id} onDone={reload} />
    </Screen>
  );
}

function EventSheet({ visible, onClose, serverId, onDone }: { visible: boolean; onClose: () => void; serverId: string; onDone: () => void }) {
  const toast = useToast();
  const [title, setTitle] = useState(''); const [desc, setDesc] = useState(''); const [fee, setFee] = useState('');
  const [days, setDays] = useState('1'); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      const at = new Date(Date.now() + (parseFloat(days) || 1) * 86400000).toISOString();
      await api.post(`/server/${serverId}/event`, { title: title.trim(), description: desc.trim(), scheduledAt: at, entryFee: parseInt(fee, 10) || 0 });
      toast.show({ title: 'Event scheduled', type: 'success' }); setTitle(''); setDesc(''); setFee(''); onClose(); onDone();
    } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Schedule an event" subtitle="All members get a notification.">
      <Input label="Title" value={title} onChangeText={setTitle} icon="trophy-outline" placeholder="Weekend Tournament" maxLength={60} />
      <Input label="Description" value={desc} onChangeText={setDesc} multiline placeholder="Rules, prizes…" maxLength={300} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1 }}><Input label="Starts in (days)" value={days} onChangeText={(t) => setDays(t.replace(/[^\d.]/g, ''))} keyboardType="decimal-pad" icon="time-outline" /></View>
        <View style={{ flex: 1 }}><Input label="Entry fee" value={fee} onChangeText={(t) => setFee(t.replace(/\D/g, ''))} keyboardType="number-pad" icon="cash-outline" placeholder="0" /></View>
      </View>
      <View style={{ paddingBottom: 8 }}><Button title="Schedule event" icon="calendar" disabled={title.trim().length < 3} loading={busy} onPress={submit} /></View>
    </Sheet>
  );
}
