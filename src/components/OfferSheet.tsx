import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { Input } from './Input';
import { Button } from './Button';
import { Chip } from './Chip';
import { CoinText } from './CoinText';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { GAME_TYPES } from '../utils/format';
import { font } from '../theme/tokens';

const PRESETS = [50, 100, 250, 500, 1000];

/** "Send Coin Offer" — pick a stake + game, optionally add match conditions. */
export function OfferSheet({ visible, onClose, opponent, onSubmit, defaultGame, defaultAmount }: {
  visible: boolean; onClose: () => void; opponent?: string; defaultGame?: string; defaultAmount?: number;
  onSubmit: (o: { amount: number; gameType: string; conditions?: string }) => Promise<void>;
}) {
  const { colors } = useTheme();
  const { user } = useAuth();
  const [amount, setAmount] = useState('');
  const [game, setGame] = useState('EIGHT_BALL');
  const [conditions, setConditions] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => { if (visible) { setAmount(defaultAmount ? String(defaultAmount) : ''); setGame(defaultGame && defaultGame !== 'OTHER' ? defaultGame : 'EIGHT_BALL'); setConditions(''); setErr(null); } }, [visible, defaultGame, defaultAmount]);

  const n = parseInt(amount, 10) || 0;
  const send = async () => {
    if (n <= 0) { setErr('Enter a stake amount.'); return; }
    if (n > (user?.coinBalance || 0)) { setErr("You don't have enough coins for that stake."); return; }
    setBusy(true); setErr(null);
    try { await onSubmit({ amount: n, gameType: game, conditions: conditions.trim() || undefined }); onClose(); }
    catch (e: any) { setErr(e.message); } finally { setBusy(false); }
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={opponent ? `Challenge ${opponent}` : 'Send coin offer'} subtitle="Both stakes are locked in escrow when the offer is accepted.">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <Text style={[font.small, { color: colors.textSecondary }]}>Your balance</Text><CoinText value={user?.coinBalance || 0} size={14} />
      </View>
      <Input label="Stake (coins)" value={amount} onChangeText={(t) => setAmount(t.replace(/\D/g, ''))} keyboardType="number-pad" icon="cash-outline" placeholder="e.g. 200" error={err} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 16 }}>
        {PRESETS.map((p) => <Chip key={p} label={String(p)} active={n === p} onPress={() => setAmount(String(p))} />)}
      </ScrollView>
      <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '700', marginBottom: 8, marginLeft: 2 }}>Game</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 16 }}>
        {GAME_TYPES.map((g) => <Chip key={g.id} label={g.label} icon={g.icon as any} active={game === g.id} onPress={() => setGame(g.id)} />)}
      </View>
      <Input label="Match conditions (optional)" value={conditions} onChangeText={setConditions} multiline placeholder="e.g. Race to 5, no bank shots…" maxLength={300} />
      <View style={{ paddingBottom: 8 }}><Button title={n ? `Send ${n.toLocaleString()} coin offer` : 'Send offer'} icon="paper-plane" loading={busy} onPress={send} /></View>
    </Sheet>
  );
}
