import React from 'react';
import { Text, View } from 'react-native';
import { Screen } from '../../src/components/Screen';
import { Header, SectionTitle } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Button } from '../../src/components/Button';
import { Card } from '../../src/components/Card';
import { Chip } from '../../src/components/Chip';
import { Row } from '../../src/components/Row';
import { Skeleton } from '../../src/components/Motion';
import { useToast } from '../../src/components/Toast';
import { api } from '../../src/api/client';
import { useSettings } from '../../src/hooks/useSettings';
import { useTheme } from '../../src/theme/ThemeContext';

export default function PrivacySettings() {
  const st = useSettings(); const { colors } = useTheme(); const toast = useToast();
  const p = st.data?.settings.privacy;
  const set = (patch: any) => st.update({ privacy: patch }, (s) => ({ ...s, privacy: { ...s.privacy, ...patch } }));
  const unblock = async (id: string) => { try { await api.del(`/settings/blocked/${id}`); st.reload(); toast.show({ title: 'Player unblocked', type: 'success' }); } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); } };

  return (
    <Screen header={<Header title="Privacy" subtitle="Control who sees what" />}>
      {!p ? <Skeleton height={300} radius={20} /> : <>
        <SectionTitle title="Profile visibility" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([['PUBLIC', 'Public'], ['FOLLOWERS', 'Followers'], ['PRIVATE', 'Only me']] as const).map(([v, l]) => <Chip key={v} label={l} active={p.profileVisibility === v} onPress={() => set({ profileVisibility: v })} />)}
        </View>
        <SectionTitle title="Who can challenge me" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([['EVERYONE', 'Everyone'], ['FOLLOWING', 'People I follow'], ['NOBODY', 'Nobody']] as const).map(([v, l]) => <Chip key={v} label={l} active={p.allowChallengesFrom === v} onPress={() => set({ allowChallengesFrom: v })} />)}
        </View>
        <SectionTitle title="Shown on my profile" />
        <Card padded={false}>
          <Row icon="cash" title="Show coin balance" toggle={p.showCoinBalance} onToggle={(v) => set({ showCoinBalance: v })} />
          <Row icon="trophy" title="Show match history" toggle={p.showGameHistory} onToggle={(v) => set({ showGameHistory: v })} last />
        </Card>
        <SectionTitle title={`Blocked players (${st.data?.blocked.length || 0})`} />
        {!st.data?.blocked.length ? <Text style={{ color: colors.textTertiary }}>You haven't blocked anyone.</Text> : st.data.blocked.map((b) => (
          <Card key={b.id} style={{ marginBottom: 8 }} padded={false}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
              <Avatar name={b.username} uri={b.photoUrl} size={40} />
              <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }}>{b.username}</Text>
              <View style={{ width: 100 }}><Button title="Unblock" size="sm" variant="secondary" onPress={() => unblock(b.id)} /></View>
            </View>
          </Card>
        ))}
      </>}
    </Screen>
  );
}
