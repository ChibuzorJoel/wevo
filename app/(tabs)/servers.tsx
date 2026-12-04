import React, { useState } from 'react';
import { ScrollView, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Screen } from '../../src/components/Screen';
import { IconButton, SectionTitle, TabHeader } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip, Pill } from '../../src/components/Chip';
import { Input } from '../../src/components/Input';
import { Press } from '../../src/components/Press';
import { LiveDot, Reveal, Skeleton } from '../../src/components/Motion';
import { CoinText } from '../../src/components/CoinText';
import { EmptyState, ErrorState } from '../../src/components/EmptyState';
import { Sheet } from '../../src/components/Sheet';
import { OfferSheet } from '../../src/components/OfferSheet';
import { ServerCard } from '../../src/components/ServerCard';
import { useToast } from '../../src/components/Toast';
import { api } from '../../src/api/client';
import { challengeUser } from '../../src/api/actions';
import { useAuth } from '../../src/context/AuthContext';
import { useLiveEvent } from '../../src/context/LiveContext';
import { useQuery } from '../../src/hooks/useQuery';
import { useTheme } from '../../src/theme/ThemeContext';
import { GAME_TYPES, dateTime, gameLabel } from '../../src/utils/format';
import type { EventT, Game, ReadyPlayer, ServerT } from '../../src/api/types';

type View_ = 'discover' | 'mine';

export default function ServersTab() {
  const { colors } = useTheme();
  const { refreshUser } = useAuth();
  const toast = useToast();
  const [view, setView] = useState<View_>('discover');
  const [q, setQ] = useState('');
  const [gt, setGt] = useState<string | null>(null);
  const [create, setCreate] = useState(false);
  const [joinSheet, setJoinSheet] = useState(false);
  const [readySheet, setReadySheet] = useState(false);
  const [challenge, setChallenge] = useState<ReadyPlayer | null>(null);
  const [joining, setJoining] = useState<string | null>(null);
  const [pwFor, setPwFor] = useState<ServerT | null>(null);

  const servers = useQuery(() => api.get<{ servers: ServerT[] }>('/server', { search: q.trim() || undefined, gameType: gt || undefined }), [q, gt]);
  const mine = useQuery(() => api.get<{ servers: ServerT[] }>('/server/my'));
  const live = useQuery(() => api.get<{ players: ReadyPlayer[] }>('/server/ready/live'));
  const myReady = useQuery(() => api.get<{ ready: any[] }>('/server/ready/mine'));
  const events = useQuery(() => api.get<{ events: EventT[] }>('/server/events/upcoming'));
  const open = useQuery(() => api.get<{ games: Game[] }>('/game/open', { gameType: gt || undefined }), [gt]);

  const reloadAll = () => { servers.reload(); mine.reload(); live.reload(); myReady.reload(); events.reload(); open.reload(); };
  useLiveEvent('player:ready', () => live.reload());
  useLiveEvent('player:unready', () => live.reload());
  useLiveEvent('server:event', () => events.reload());
  useLiveEvent('ad:new', () => open.reload());

  const join = async (s: ServerT, password?: string) => {
    setJoining(s.id);
    try { await api.post('/server/join', { serverId: s.id, password }); toast.show({ title: `Joined ${s.name}`, type: 'success' }); setPwFor(null); reloadAll(); }
    catch (e: any) { if (e.data?.requiresPassword) setPwFor(s); else toast.show({ title: "Couldn't join", message: e.message, type: 'error' }); }
    finally { setJoining(null); }
  };

  const acceptOpen = async (g: Game) => {
    try { const r = await api.post<{ conversationId: string }>(`/game/${g.id}/accept`); refreshUser(); open.reload(); router.push(`/chat/${r.conversationId}`); }
    catch (e: any) { toast.show({ title: "Couldn't accept", message: e.message, type: 'error' }); open.reload(); }
  };
  const registerEvent = async (e: EventT) => {
    try { await api.post(`/server/${e.serverId}/events/${e.id}/register`); toast.show({ title: 'Registered ✅', message: e.entryFee ? `${e.entryFee} coins entry paid.` : undefined, type: 'success' }); events.reload(); refreshUser(); }
    catch (err: any) { toast.show({ title: "Couldn't register", message: err.message, type: 'error' }); }
  };

  const list = view === 'mine' ? mine : servers;
  const rows = (list.data?.servers || []).filter((s) => view === 'discover' || !q.trim() || s.name.toLowerCase().includes(q.toLowerCase()));
  const amReady = !!myReady.data?.ready.length;

  return (
    <Screen tabBar refreshing={servers.refreshing} onRefresh={() => { servers.refresh(); reloadAll(); }}>
      <TabHeader title="Servers" subtitle="Find players and start a match" right={<><IconButton name="key-outline" onPress={() => setJoinSheet(true)} /><IconButton name="add" onPress={() => setCreate(true)} /></>} />

      {/* Ready banner */}
      <Reveal>
        <Press onPress={() => setReadySheet(true)} scaleTo={0.985}>
          <LinearGradient colors={amReady ? [colors.success + '33', colors.surface] : [colors.primary + '44', colors.surface]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderColor: amReady ? colors.success + '66' : colors.borderStrong }}>
            <View style={{ width: 50, height: 50, borderRadius: 16, backgroundColor: (amReady ? colors.success : colors.primary) + '2A', alignItems: 'center', justifyContent: 'center' }}>
              {amReady ? <LiveDot size={10} /> : <Ionicons name="flash" size={24} color={colors.glow} />}
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 16.5, fontWeight: '800' }}>{amReady ? "You're ready to contest" : 'Ready to contest?'}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{amReady ? `${myReady.data!.ready.map((r) => r.serverName).join(', ')} can see you` : 'Let your servers know you want a match.'}</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </LinearGradient>
        </Press>
      </Reveal>

      {/* Live ready players */}
      <SectionTitle title="Ready to contest now" />
      {live.loading ? <Skeleton height={130} radius={20} /> : !live.data?.players.length ? (
        <Card><View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}><Ionicons name="moon-outline" size={22} color={colors.textTertiary} /><Text style={{ color: colors.textSecondary, flex: 1 }}>Nobody is ready right now. Join a server to see players who are looking for a match.</Text></View></Card>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12 }}>
          {live.data.players.map((p, i) => (
            <Reveal key={p.id} index={i}>
              <Card style={{ width: 176 }} glowing>
                <View style={{ alignItems: 'center' }}>
                  <Avatar name={p.user.username} uri={p.user.photoUrl} size={56} ready />
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '800', fontSize: 15, marginTop: 8 }}>{p.user.username}</Text>
                  <Text numberOfLines={1} style={{ color: colors.textSecondary, fontSize: 12, marginTop: 1 }}>{gameLabel(p.gameType)}</Text>
                  <View style={{ marginVertical: 8 }}>{p.stake ? <CoinText value={p.stake} size={15} /> : <Pill label="FRIENDLY" tone="muted" />}</View>
                  <Button title="Challenge" size="sm" icon="flash" onPress={() => setChallenge(p)} />
                </View>
              </Card>
            </Reveal>
          ))}
        </ScrollView>
      )}

      {/* Open challenges & sponsored */}
      <SectionTitle title="Open challenges" action="Advertise" onAction={() => router.push('/advertise')} />
      {open.loading ? <Skeleton height={80} radius={20} /> : !open.data?.games.length ? (
        <Text style={{ color: colors.textTertiary, fontSize: 14 }}>No open challenges. Post one with “Advertise”.</Text>
      ) : open.data.games.slice(0, 6).map((g, i) => (
        <Reveal key={g.id} index={i}>
          <Card style={{ marginBottom: 10 }} glowing={g.isAd} padded={false}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
              <Avatar name={g.player1.username} uri={g.player1.photoUrl} size={44} />
              <View style={{ flex: 1 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700', fontSize: 15, flexShrink: 1 }}>{g.title || gameLabel(g.gameType)}</Text>
                  {g.isAd && <Pill label="SPONSORED" tone="warning" />}
                </View>
                <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>by {g.player1.username} · {gameLabel(g.gameType)}</Text>
              </View>
              <View style={{ alignItems: 'flex-end', gap: 6 }}>
                {g.stakeAmount ? <CoinText value={g.stakeAmount} size={14} /> : <Pill label="FREE" tone="muted" />}
                <View style={{ width: 84 }}><Button title="Accept" size="sm" onPress={() => acceptOpen(g)} /></View>
              </View>
            </View>
          </Card>
        </Reveal>
      ))}

      {/* Events */}
      {!!events.data?.events.length && (
        <>
          <SectionTitle title="Upcoming events" />
          {events.data.events.slice(0, 4).map((e, i) => (
            <Reveal key={e.id} index={i}>
              <Card style={{ marginBottom: 10 }} padded={false}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
                  <View style={{ width: 48, height: 48, borderRadius: 16, backgroundColor: colors.warning + '22', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="calendar" size={22} color={colors.warning} /></View>
                  <View style={{ flex: 1 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{e.title}</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>{e.serverName} · {dateTime(e.scheduledAt)}</Text>
                    <Text style={{ color: colors.textTertiary, fontSize: 12, marginTop: 1 }}>{e.attendeeCount} going{e.entryFee ? ` · ${e.entryFee} coin entry` : ' · free entry'}</Text>
                  </View>
                  {e.registered ? <Pill label="GOING" tone="success" icon="checkmark" /> : <View style={{ width: 92 }}><Button title="Register" size="sm" variant="soft" onPress={() => registerEvent(e)} /></View>}
                </View>
              </Card>
            </Reveal>
          ))}
        </>
      )}

      {/* Server list */}
      <SectionTitle title="Game servers" />
      <View style={{ flexDirection: 'row', gap: 8, marginBottom: 12 }}>
        <Chip label="Discover" icon="compass" active={view === 'discover'} onPress={() => setView('discover')} />
        <Chip label="My servers" icon="albums" count={mine.data?.servers.length} active={view === 'mine'} onPress={() => setView('mine')} />
      </View>
      <Input value={q} onChangeText={setQ} icon="search" placeholder="Search servers" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        <Chip label="All games" active={!gt} onPress={() => setGt(null)} />
        {GAME_TYPES.filter((g) => g.id !== 'OTHER').map((g) => <Chip key={g.id} label={g.label} icon={g.icon as any} active={gt === g.id} onPress={() => setGt(gt === g.id ? null : g.id)} />)}
      </ScrollView>

      {list.loading ? [0, 1, 2].map((i) => <Skeleton key={i} height={130} radius={20} style={{ marginBottom: 12 }} />)
        : list.error ? <ErrorState message={list.error} onRetry={list.reload} />
        : !rows.length ? <EmptyState icon="game-controller" title={view === 'mine' ? "You haven't joined a server" : 'No servers found'} message={view === 'mine' ? 'Join a public server or create your own to start playing.' : 'Try another search, or create the first one.'} action={view === 'mine' ? 'Discover servers' : 'Create server'} onAction={() => (view === 'mine' ? setView('discover') : setCreate(true))} />
        : rows.map((s, i) => <Reveal key={s.id} index={i}><ServerCard s={s} joining={joining === s.id} onOpen={() => router.push(`/server/${s.id}`)} onJoin={() => join(s)} /></Reveal>)}

      <CreateServerSheet visible={create} onClose={() => setCreate(false)} onCreated={(id) => { reloadAll(); router.push(`/server/${id}`); }} />
      <JoinSheet visible={joinSheet} onClose={() => setJoinSheet(false)} onJoined={(id) => { reloadAll(); router.push(`/server/${id}`); }} />
      <PasswordSheet server={pwFor} onClose={() => setPwFor(null)} onSubmit={(pw) => pwFor && join(pwFor, pw)} />
      <ReadySheet visible={readySheet} onClose={() => setReadySheet(false)} servers={mine.data?.servers || []} current={myReady.data?.ready || []} onChanged={() => { myReady.reload(); live.reload(); }} onFind={() => { setReadySheet(false); setView('discover'); }} />
      <OfferSheet visible={!!challenge} onClose={() => setChallenge(null)} opponent={challenge?.user.username} defaultGame={challenge?.gameType} defaultAmount={challenge?.stake || undefined}
        onSubmit={async (o) => { const cid = await challengeUser(challenge!.user.id, o); router.push(`/chat/${cid}`); }} />
    </Screen>
  );
}

function CreateServerSheet({ visible, onClose, onCreated }: { visible: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [name, setName] = useState(''); const [desc, setDesc] = useState(''); const [gt, setGt] = useState('EIGHT_BALL');
  const [isPublic, setPublic] = useState(true); const [pw, setPw] = useState(''); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try { const r = await api.post<{ server: ServerT }>('/server/create', { name: name.trim(), description: desc.trim(), gameType: gt, isPublic, password: isPublic ? undefined : pw }); setName(''); setDesc(''); setPw(''); onClose(); onCreated(r.server.id); }
    catch (e: any) { toast.show({ title: "Couldn't create server", message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Create a server" subtitle="Host matches and events for your community.">
      <Input label="Server name" value={name} onChangeText={setName} icon="shield-outline" placeholder="Lagos 8 Ball League" maxLength={50} />
      <Input label="Description" value={desc} onChangeText={setDesc} multiline placeholder="What is this server about?" maxLength={200} />
      <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 8 }}>Game</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>{GAME_TYPES.map((g) => <Chip key={g.id} label={g.label} icon={g.icon as any} active={gt === g.id} onPress={() => setGt(g.id)} />)}</View>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surface, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.border, marginBottom: 14 }}>
        <View style={{ flex: 1 }}><Text style={{ color: colors.text, fontWeight: '700' }}>{isPublic ? 'Public server' : 'Private server'}</Text><Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>{isPublic ? 'Anyone can find and join.' : 'Hidden. Join by password or invite code.'}</Text></View>
        <Switch value={!isPublic} onValueChange={(v) => setPublic(!v)} trackColor={{ false: colors.surface3, true: colors.primary }} thumbColor="#fff" />
      </View>
      {!isPublic && <Input label="Server password" value={pw} onChangeText={setPw} secureTextEntry icon="lock-closed-outline" placeholder="At least 4 characters" />}
      <View style={{ paddingBottom: 8 }}><Button title="Create server" icon="add-circle" disabled={name.trim().length < 3 || (!isPublic && pw.length < 4)} loading={busy} onPress={submit} /></View>
    </Sheet>
  );
}

function JoinSheet({ visible, onClose, onJoined }: { visible: boolean; onClose: () => void; onJoined: (id: string) => void }) {
  const toast = useToast();
  const [code, setCode] = useState(''); const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const r = await api.post<{ serverId: string }>('/server/join', { inviteCode: code.trim() }); setCode(''); onClose(); onJoined(r.serverId); }
    catch (e: any) { toast.show({ title: "Couldn't join", message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Join with invite code" subtitle="Got a code from a server owner? Enter it here." scroll={false}>
      <Input value={code} onChangeText={(t) => setCode(t.toUpperCase())} icon="key-outline" placeholder="A1B2C3D4" autoCapitalize="characters" autoCorrect={false} maxLength={12} />
      <View style={{ paddingBottom: 8 }}><Button title="Join server" disabled={code.trim().length < 4} loading={busy} onPress={go} /></View>
    </Sheet>
  );
}

function PasswordSheet({ server, onClose, onSubmit }: { server: ServerT | null; onClose: () => void; onSubmit: (pw: string) => void }) {
  const [pw, setPw] = useState('');
  return (
    <Sheet visible={!!server} onClose={() => { setPw(''); onClose(); }} title="Private server" subtitle={server ? `Enter the password for ${server.name}.` : undefined} scroll={false}>
      <Input value={pw} onChangeText={setPw} secureTextEntry icon="lock-closed-outline" placeholder="Server password" />
      <View style={{ paddingBottom: 8 }}><Button title="Join" disabled={!pw} onPress={() => { onSubmit(pw); setPw(''); }} /></View>
    </Sheet>
  );
}

function ReadySheet({ visible, onClose, servers, current, onChanged, onFind }: { visible: boolean; onClose: () => void; servers: ServerT[]; current: any[]; onChanged: () => void; onFind: () => void }) {
  const { colors } = useTheme();
  const toast = useToast();
  const [stake, setStake] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const readyIds = new Set(current.map((c) => c.serverId));

  const toggle = async (s: ServerT) => {
    setBusy(s.id);
    try {
      if (readyIds.has(s.id)) await api.del(`/server/${s.id}/ready`);
      else await api.post(`/server/${s.id}/ready`, { gameType: s.gameType, stake: parseInt(stake, 10) || 0, minutes: 30 });
      onChanged();
    } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); } finally { setBusy(null); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Ready to contest" subtitle="Players in the server get an alert. Ready status lasts 30 minutes.">
      <Input label="Stake you want to play for (optional)" value={stake} onChangeText={(t) => setStake(t.replace(/\D/g, ''))} keyboardType="number-pad" icon="cash-outline" placeholder="0 = friendly" />
      {!servers.length ? (
        <View style={{ alignItems: 'center', paddingVertical: 12 }}><Text style={{ color: colors.textSecondary, textAlign: 'center', marginBottom: 12 }}>Join a server first, then mark yourself ready.</Text><Button title="Find a server" full={false} onPress={onFind} /></View>
      ) : servers.map((s) => {
        const on = readyIds.has(s.id);
        return (
          <View key={s.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, borderBottomWidth: 0.5, borderBottomColor: colors.border }}>
            <View style={{ flex: 1 }}><Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>{s.name}</Text><Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{gameLabel(s.gameType)}</Text></View>
            <View style={{ width: 110 }}><Button title={on ? 'Stop' : "I'm ready"} size="sm" variant={on ? 'secondary' : 'primary'} icon={on ? 'close' : 'flash'} loading={busy === s.id} onPress={() => toggle(s)} /></View>
          </View>
        );
      })}
    </Sheet>
  );
}
