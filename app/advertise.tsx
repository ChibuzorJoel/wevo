import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Screen } from '../src/components/Screen';
import { Header, SectionTitle } from '../src/components/Header';
import { Card } from '../src/components/Card';
import { Press } from '../src/components/Press';
import { Button } from '../src/components/Button';
import { Chip, Pill } from '../src/components/Chip';
import { Input } from '../src/components/Input';
import { Reveal } from '../src/components/Motion';
import { CoinText } from '../src/components/CoinText';
import { useToast } from '../src/components/Toast';
import { useAuth } from '../src/context/AuthContext';
import { useQuery } from '../src/hooks/useQuery';
import { useTheme } from '../src/theme/ThemeContext';
import { api } from '../src/api/client';
import { GAME_TYPES } from '../src/utils/format';
import type { ServerT } from '../src/api/types';

interface Tier { id: string; price: number; hours: number; label: string; perk: string }

export default function Advertise() {
  const { colors } = useTheme(); const toast = useToast(); const { user, patchUser } = useAuth();
  const tiers = useQuery(() => api.get<{ tiers: Tier[] }>('/ads/tiers'), [], { focus: false });
  const servers = useQuery(() => api.get<{ servers: ServerT[] }>('/server/my'), [], { focus: false });
  const [title, setTitle] = useState(''); const [game, setGame] = useState(GAME_TYPES[0].id); const [stake, setStake] = useState('100');
  const [tier, setTier] = useState('BASIC'); const [serverId, setServerId] = useState<string | null>(null); const [cond, setCond] = useState('');
  const [busy, setBusy] = useState(false);
  const t = tiers.data?.tiers.find((x) => x.id === tier);
  const need = (t?.price || 0); const bal = user?.coinBalance || 0;

  const submit = async () => {
    setBusy(true);
    try {
      await api.post('/ads', { title: title.trim(), gameType: game, stakeAmount: Number(stake || 0), tier, serverId: serverId || undefined, conditions: cond.trim() || undefined });
      patchUser({ coinBalance: bal - need });
      toast.show({ title: 'Your game is live', message: 'Players can now accept your challenge.', type: 'success' }); router.back();
    } catch (e: any) { toast.show({ title: "Couldn't publish", message: e.message, type: 'error' }); } finally { setBusy(false); }
  };

  return (
    <Screen header={<Header title="Advertise a game" subtitle="Spend coins to reach more players" />} keyboard>
      <SectionTitle title="Game" />
      <Input label="Title" value={title} onChangeText={setTitle} placeholder="e.g. Friday night 1v1" icon="megaphone" maxLength={60} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }}>
        {GAME_TYPES.map((g) => <Chip key={g.id} label={g.label} icon={g.icon as any} active={game === g.id} onPress={() => setGame(g.id)} />)}
      </ScrollView>
      <Input label="Stake per player (coins)" value={stake} onChangeText={(v) => setStake(v.replace(/\D/g, ''))} keyboardType="number-pad" icon="cash" />
      <Input label="Conditions (optional)" value={cond} onChangeText={setCond} placeholder="Rules, map, time limit…" multiline />

      {!!servers.data?.servers.length && <>
        <SectionTitle title="Post in" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 6 }}>
          <Chip label="Everywhere" active={!serverId} onPress={() => setServerId(null)} />
          {servers.data.servers.map((s) => <Chip key={s.id} label={s.name} active={serverId === s.id} onPress={() => setServerId(s.id)} />)}
        </ScrollView>
      </>}

      <SectionTitle title="Boost level" />
      {tiers.data?.tiers.map((x, i) => {
        const on = tier === x.id;
        return (
          <Reveal key={x.id} index={i}>
            <Press onPress={() => setTier(x.id)} style={{ marginBottom: 10 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 15, borderRadius: 20, borderWidth: 2, borderColor: on ? colors.primaryLight : colors.border, backgroundColor: on ? colors.primary + '1F' : colors.surface }}>
                <Ionicons name={on ? 'radio-button-on' : 'radio-button-off'} size={22} color={on ? colors.primaryLight : colors.textTertiary} />
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}><Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>{x.label}</Text>{x.id === 'FEATURED' && <Pill label="Best value" tone="success" />}</View>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{x.perk}</Text>
                </View>
                <CoinText value={x.price} size={16} />
              </View>
            </Press>
          </Reveal>
        );
      })}

      <Card style={{ marginTop: 6, marginBottom: 14 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: colors.textSecondary }}>Your balance</Text><CoinText value={bal} /></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 }}><Text style={{ color: colors.textSecondary }}>Ad cost</Text><CoinText value={need} /></View>
        {bal < need && <Text style={{ color: colors.danger, marginTop: 10, fontSize: 13 }}>Not enough coins — top up in your wallet first.</Text>}
      </Card>
      <Button title={bal < need ? 'Add coins' : 'Publish game'} icon={bal < need ? 'wallet' : 'rocket'} loading={busy} disabled={bal >= need && title.trim().length < 3} onPress={bal < need ? () => router.push('/wallet') : submit} />
    </Screen>
  );
}
