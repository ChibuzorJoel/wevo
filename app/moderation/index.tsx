import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Screen } from '../../src/components/Screen';
import { Header } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { Chip, Pill } from '../../src/components/Chip';
import { Button } from '../../src/components/Button';
import { Avatar } from '../../src/components/Avatar';
import { EmptyState, ErrorState } from '../../src/components/EmptyState';
import { Reveal, Skeleton } from '../../src/components/Motion';
import { CoinText } from '../../src/components/CoinText';
import { Confirm } from '../../src/components/Dialogs';
import { useToast } from '../../src/components/Toast';
import { useAuth } from '../../src/context/AuthContext';
import { useQuery } from '../../src/hooks/useQuery';
import { useTheme } from '../../src/theme/ThemeContext';
import { api } from '../../src/api/client';
import { FLAG_LABEL, gameLabel, riskColor, timeAgo } from '../../src/utils/format';

const TABS = ['Games', 'Reports', 'Payouts', 'Logs'] as const;
type Tab = typeof TABS[number];
const id = (x: any) => x?.id || x?._id;

export default function Moderation() {
  const { colors } = useTheme(); const toast = useToast(); const { isAdmin } = useAuth();
  const [tab, setTab] = useState<Tab>('Games');
  const [confirm, setConfirm] = useState<null | { id: string; action: 'approve' | 'reject' }>(null);
  const stats = useQuery(() => api.get<any>('/moderation/stats'));
  const games = useQuery(() => api.get<{ games: any[] }>('/moderation/pending-games'), [], { focus: true });
  const reports = useQuery(() => api.get<{ reports: any[] }>('/moderation/reports?status=PENDING'), []);
  const pay = useQuery(() => (isAdmin ? api.get<{ withdrawals: any[] }>('/moderation/withdrawals') : Promise.resolve({ withdrawals: [] })), [isAdmin]);
  const logs = useQuery(() => api.get<{ logs: any[] }>('/moderation/logs?limit=40'), [], { focus: false });
  const reloadAll = () => { stats.reload(); games.reload(); reports.reload(); pay.reload(); logs.reload(); };

  const resolve = async (rid: string, status: 'RESOLVED' | 'DISMISSED') => {
    try { await api.patch(`/moderation/reports/${rid}`, { status }); toast.show({ title: status === 'RESOLVED' ? 'Report resolved' : 'Report dismissed', type: 'success' }); reloadAll(); }
    catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); }
  };
  const review = async () => {
    if (!confirm) return;
    try { await api.post(`/moderation/withdrawals/${confirm.id}`, { action: confirm.action }); toast.show({ title: confirm.action === 'approve' ? 'Payout approved' : 'Payout rejected', type: 'success' }); setConfirm(null); reloadAll(); }
    catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); setConfirm(null); }
  };

  const s = stats.data;
  const tiles: [string, number | undefined, keyof typeof Ionicons.glyphMap, string][] = [
    ['To verify', (s?.pendingGames || 0) + (s?.disputedGames || 0), 'checkmark-done-circle', colors.primaryLight], ['Flagged', s?.flagged, 'warning', colors.warning],
    ['Reports', s?.openReports, 'flag', colors.danger], ['Payouts', s?.pendingWithdrawals, 'cash', colors.success],
  ];
  const counts: Record<Tab, number | undefined> = { Games: games.data?.games.length, Reports: reports.data?.reports.length, Payouts: pay.data?.withdrawals.length, Logs: undefined };

  return (
    <Screen header={<Header title="Moderator panel" subtitle={isAdmin ? 'Administrator' : 'Moderator'} />} refreshing={games.refreshing} onRefresh={() => { reloadAll(); }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {tiles.map(([l, v, ic, c], i) => (
          <Reveal key={l} index={i} style={{ width: '48%' }}>
            <Card><Ionicons name={ic} size={22} color={c} /><Text style={{ color: colors.text, fontSize: 28, fontWeight: '900', marginTop: 8 }}>{v ?? '–'}</Text><Text style={{ color: colors.textSecondary, fontSize: 12.5, fontWeight: '700' }}>{l}</Text></Card>
          </Reveal>
        ))}
      </View>

      <View style={{ flexDirection: 'row', gap: 8, marginVertical: 16 }}>
        {TABS.filter((t) => t !== 'Payouts' || isAdmin).map((t) => <Chip key={t} label={t} count={counts[t]} active={tab === t} onPress={() => setTab(t)} />)}
      </View>

      {tab === 'Games' && (games.loading ? <Skeleton height={110} radius={20} /> : games.error ? <ErrorState message={games.error} onRetry={games.reload} />
        : !games.data?.games.length ? <EmptyState icon="checkmark-done" title="All clear" message="No games are waiting for a decision." />
        : games.data.games.map((g, i) => (
          <Reveal key={id(g)} index={Math.min(i, 6)}>
            <Card style={{ marginBottom: 10 }} onPress={() => router.push(`/moderation/${id(g)}`)}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 }}>
                <Text style={{ color: colors.text, fontWeight: '800', flex: 1 }}>{g.title || gameLabel(g.gameType)}</Text>
                <Pill label={g.status === 'DISPUTED' ? 'Disputed' : 'Verify'} tone={g.status === 'DISPUTED' ? 'danger' : 'warning'} />
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Avatar name={g.player1?.username} uri={g.player1?.photoUrl} size={34} /><Text style={{ color: colors.textSecondary, fontWeight: '800' }}>vs</Text><Avatar name={g.player2?.username} uri={g.player2?.photoUrl} size={34} />
                <Text style={{ color: colors.text, fontWeight: '600', flex: 1 }} numberOfLines={1}>{g.player1?.username} · {g.player2?.username}</Text>
                <CoinText value={(g.stakeAmount || 0) * 2} />
              </View>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 10, alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Ionicons name="speedometer" size={14} color={riskColor(g.riskScore, colors)} /><Text style={{ color: riskColor(g.riskScore, colors), fontWeight: '800', fontSize: 12.5 }}>Risk {g.riskScore || 0}</Text></View>
                {(g.flags || []).map((f: string) => <Pill key={f} label={FLAG_LABEL[f] || f} tone="danger" />)}
                <Text style={{ color: colors.textTertiary, fontSize: 12, marginLeft: 'auto' }}>{timeAgo(g.updatedAt)}</Text>
              </View>
            </Card>
          </Reveal>
        )))}

      {tab === 'Reports' && (!reports.data?.reports.length ? <EmptyState icon="flag" title="No open reports" /> : reports.data.reports.map((r) => (
        <Card key={id(r)} style={{ marginBottom: 10 }}>
          <Text style={{ color: colors.text, fontWeight: '800' }}>{r.reported?.username || 'Player'} <Text style={{ color: colors.textSecondary, fontWeight: '500' }}>reported by {r.reporter?.username}</Text></Text>
          <Text style={{ color: colors.textSecondary, marginTop: 6, lineHeight: 20 }}>{r.reason}</Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <View style={{ flex: 1 }}><Button title="Dismiss" size="sm" variant="secondary" onPress={() => resolve(id(r), 'DISMISSED')} /></View>
            <View style={{ flex: 1 }}><Button title="Resolve" size="sm" onPress={() => resolve(id(r), 'RESOLVED')} /></View>
          </View>
        </Card>
      )))}

      {tab === 'Payouts' && isAdmin && (!pay.data?.withdrawals.length ? <EmptyState icon="cash" title="No pending payouts" /> : pay.data.withdrawals.map((w) => (
        <Card key={id(w)} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <View><Text style={{ color: colors.text, fontWeight: '800' }}>{w.user?.username}</Text><Text style={{ color: colors.textSecondary, fontSize: 12.5 }}>{w.meta?.destination || w.user?.email} · {timeAgo(w.createdAt)}</Text></View>
            <CoinText value={Math.abs(w.amount)} size={17} />
          </View>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 12 }}>
            <View style={{ flex: 1 }}><Button title="Reject" size="sm" variant="danger" onPress={() => setConfirm({ id: id(w), action: 'reject' })} /></View>
            <View style={{ flex: 1 }}><Button title="Approve" size="sm" onPress={() => setConfirm({ id: id(w), action: 'approve' })} /></View>
          </View>
        </Card>
      )))}

      {tab === 'Logs' && (!logs.data?.logs.length ? <EmptyState icon="document-text" title="No activity yet" /> : logs.data.logs.map((l) => (
        <Card key={id(l)} style={{ marginBottom: 8 }} padded={false}>
          <View style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: colors.primaryLight, fontWeight: '800', fontSize: 12.5 }}>{String(l.action).replace(/_/g, ' ')}</Text><Text style={{ color: colors.textTertiary, fontSize: 12 }}>{timeAgo(l.createdAt)}</Text></View>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 3 }}>{l.moderator?.username || 'system'}{l.target?.username ? ` → ${l.target.username}` : ''}{l.note ? ` · ${l.note}` : ''}</Text>
          </View>
        </Card>
      )))}

      <Confirm visible={!!confirm} onClose={() => setConfirm(null)} onConfirm={review} danger={confirm?.action === 'reject'} title={confirm?.action === 'approve' ? 'Approve payout?' : 'Reject payout?'} message={confirm?.action === 'approve' ? 'Mark this withdrawal as paid.' : 'The coins are returned to the player.'} confirmLabel={confirm?.action === 'approve' ? 'Approve' : 'Reject'} />
    </Screen>
  );
}
