import React, { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { Screen } from '../../src/components/Screen';
import { Header, SectionTitle } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { Pill } from '../../src/components/Chip';
import { Button } from '../../src/components/Button';
import { Input } from '../../src/components/Input';
import { Avatar } from '../../src/components/Avatar';
import { Press } from '../../src/components/Press';
import { ErrorState } from '../../src/components/EmptyState';
import { Skeleton } from '../../src/components/Motion';
import { CoinText } from '../../src/components/CoinText';
import { Confirm, ImageViewer } from '../../src/components/Dialogs';
import { useToast } from '../../src/components/Toast';
import { useQuery } from '../../src/hooks/useQuery';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/api/client';
import { assetUrl } from '../../src/config';
import { FLAG_LABEL, riskColor, clock, gameLabel, dateTime } from '../../src/utils/format';

const uid = (x: any) => String(x?.id || x?._id || x || '');

export default function ModGame() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme(); const toast = useToast();
  const q = useQuery<any>(() => api.get(`/moderation/games/${id}`), [id], { focus: false });
  const [note, setNote] = useState(''); const [view, setView] = useState<string | null>(null);
  const [pending, setPending] = useState<null | { decision: 'WIN' | 'DRAW' | 'VOID'; winnerId?: string; label: string }>(null);
  const [busy, setBusy] = useState(false);

  const g = q.data?.game;
  const decide = async () => {
    if (!pending) return; setBusy(true);
    try { await api.post('/moderation/decide', { gameId: id, decision: pending.decision, winnerId: pending.winnerId, note: note.trim() || undefined }); toast.show({ title: 'Decision recorded', type: 'success' }); setPending(null); router.back(); }
    catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); setPending(null); } finally { setBusy(false); }
  };
  const shots: { url: string; user?: any }[] = g?.screenshots?.length ? g.screenshots : g?.screenshotUrl ? [{ url: g.screenshotUrl }] : [];
  const nameOf = (u: any) => (uid(u) === uid(g?.player1) ? g?.player1?.username : g?.player2?.username) || 'Player';
  const done = g && !['AWAITING_VERIFICATION', 'DISPUTED'].includes(g.status);

  return (
    <Screen header={<Header title="Review game" subtitle={g ? gameLabel(g.gameType) : undefined} />}>
      {q.loading ? <Skeleton height={200} radius={22} /> : q.error || !g ? <ErrorState message={q.error || 'Not found'} onRetry={q.reload} /> : <>
        <Card gradient glowing>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' }}>
            {[g.player1, g.player2].map((p: any, i: number) => (
              <React.Fragment key={i}>
                <View style={{ alignItems: 'center', width: 110 }}>
                  <Avatar name={p?.username} uri={p?.photoUrl} size={60} ring />
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '800', marginTop: 8 }}>{p?.username}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 12 }}>{p?.wins ?? 0}W · {p?.losses ?? 0}L</Text>
                </View>
                {i === 0 && <Text style={{ color: colors.textTertiary, fontWeight: '900', fontSize: 20 }}>VS</Text>}
              </React.Fragment>
            ))}
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, marginTop: 14, alignItems: 'center' }}>
            <Text style={{ color: colors.textSecondary }}>Prize pool</Text><CoinText value={(g.stakeAmount || 0) * 2} size={17} /><Pill label={g.status.replace(/_/g, ' ').toLowerCase()} tone={g.status === 'DISPUTED' ? 'danger' : 'warning'} />
          </View>
        </Card>

        <SectionTitle title="Risk assessment" />
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Text style={{ color: riskColor(g.riskScore, colors), fontSize: 34, fontWeight: '900' }}>{g.riskScore || 0}</Text>
            <View style={{ flex: 1 }}>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: colors.surface3, overflow: 'hidden' }}><View style={{ width: `${Math.min(100, g.riskScore || 0)}%`, height: 8, backgroundColor: riskColor(g.riskScore, colors) }} /></View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                {g.flags?.length ? g.flags.map((f: string) => <Pill key={f} label={FLAG_LABEL[f] || f} tone="danger" />) : <Text style={{ color: colors.success, fontWeight: '700', fontSize: 13 }}>No automated flags</Text>}
              </View>
            </View>
          </View>
          {!!g.claimedWinner && <Text style={{ color: colors.textSecondary, marginTop: 12 }}>{g.claimedBy?.username || 'A player'} claims <Text style={{ color: colors.text, fontWeight: '800' }}>{g.claimedWinner?.username || nameOf(g.claimedWinner)}</Text> won{g.conceded ? ' (conceded)' : ''}.</Text>}
        </Card>

        <SectionTitle title={`Proof (${shots.length})`} />
        {!shots.length ? <Text style={{ color: colors.textTertiary }}>No screenshots uploaded.</Text> : (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {shots.map((s, i) => (
              <Press key={i} onPress={() => setView(assetUrl(s.url) || null)}>
                <Image source={{ uri: assetUrl(s.url) }} style={{ width: 150, height: 210, borderRadius: 16, backgroundColor: colors.surface2 }} />
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 5 }}>{s.user ? nameOf(s.user) : `Shot ${i + 1}`}</Text>
              </Press>
            ))}
          </ScrollView>
        )}

        <SectionTitle title="Chat history" />
        <Card padded={false}>
          {!q.data.messages.length ? <Text style={{ color: colors.textTertiary, padding: 14 }}>No messages.</Text> : q.data.messages.slice(-30).map((m: any, i: number) => (
            <View key={uid(m)} style={{ padding: 11, borderTopWidth: i ? 0.5 : 0, borderColor: colors.border }}>
              <Text style={{ color: colors.primaryLight, fontWeight: '800', fontSize: 12 }}>{m.sender?.username} <Text style={{ color: colors.textTertiary, fontWeight: '500' }}>· {clock(m.createdAt)}</Text></Text>
              <Text style={{ color: colors.text, marginTop: 2, fontSize: 14 }}>{m.messageType === 'COIN_OFFER' ? `💰 Offer: ${m.offer?.amount} coins (${m.offer?.status})` : m.messageType === 'SCREENSHOT' ? '🖼 Screenshot' : m.content}</Text>
            </View>
          ))}
        </Card>

        {!!q.data.logs?.length && <>
          <SectionTitle title="Audit trail" />
          {q.data.logs.map((l: any) => <Text key={uid(l)} style={{ color: colors.textSecondary, fontSize: 13, marginBottom: 6 }}>{dateTime(l.createdAt)} · {l.moderator?.username || 'system'} · {String(l.action).replace(/_/g, ' ')}{l.note ? ` — ${l.note}` : ''}</Text>)}
        </>}

        {done ? <Card style={{ marginTop: 18 }}><View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}><Ionicons name="checkmark-circle" size={22} color={colors.success} /><Text style={{ color: colors.text, fontWeight: '700' }}>Already decided{g.winner ? ` — ${g.winner.username || ''} won` : ` — ${g.result || g.status}`}</Text></View></Card> : <>
          <SectionTitle title="Decision" />
          <Input label="Moderator note (shown in audit log)" value={note} onChangeText={setNote} multiline placeholder="Why you ruled this way…" />
          <View style={{ gap: 10 }}>
            {[g.player1, g.player2].map((p: any) => <Button key={uid(p)} title={`${p?.username} wins`} icon="trophy" onPress={() => setPending({ decision: 'WIN', winnerId: uid(p), label: `${p?.username} wins` })} />)}
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <View style={{ flex: 1 }}><Button title="Draw · refund" variant="secondary" onPress={() => setPending({ decision: 'DRAW', label: 'Draw — both stakes are refunded' })} /></View>
              <View style={{ flex: 1 }}><Button title="Void" variant="danger" onPress={() => setPending({ decision: 'VOID', label: 'Void — game cancelled and stakes refunded' })} /></View>
            </View>
          </View>
        </>}
      </>}
      <Confirm visible={!!pending} onClose={() => setPending(null)} title="Confirm decision" message={`${pending?.label}. This is logged and cannot be undone.`} confirmLabel="Record decision" loading={busy} onConfirm={decide} />
      <ImageViewer uri={view} onClose={() => setView(null)} />
    </Screen>
  );
}
