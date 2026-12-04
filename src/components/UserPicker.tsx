import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Avatar } from './Avatar';
import { Input } from './Input';
import { Press } from './Press';
import { api } from '../api/client';
import { useTheme } from '../theme/ThemeContext';
import type { MiniUser } from '../api/types';

/** Debounced username search; shows results as selectable rows. */
export function UserPicker({ onPick, selected = [], multi }: { onPick: (u: MiniUser) => void; selected?: string[]; multi?: boolean }) {
  const { colors } = useTheme();
  const [q, setQ] = useState('');
  const [rows, setRows] = useState<MiniUser[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (q.trim().length < 2) { setRows([]); return; }
    setLoading(true);
    const t = setTimeout(async () => {
      try { setRows((await api.get<{ users: MiniUser[] }>('/profile/search', { q: q.trim() })).users); } catch { setRows([]); } finally { setLoading(false); }
    }, 300);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <View>
      <Input value={q} onChangeText={setQ} icon="search" placeholder="Search players by username" autoCapitalize="none" autoCorrect={false} />
      {loading && <ActivityIndicator color={colors.primaryLight} style={{ marginBottom: 10 }} />}
      {!loading && q.trim().length >= 2 && !rows.length && <Text style={{ color: colors.textTertiary, textAlign: 'center', paddingVertical: 14 }}>No players found.</Text>}
      {q.trim().length < 2 && <Text style={{ color: colors.textTertiary, textAlign: 'center', paddingVertical: 14 }}>Type at least 2 letters to search.</Text>}
      {rows.map((u) => {
        const on = selected.includes(u.id);
        return (
          <Press key={u.id} onPress={() => onPick(u)} scaleTo={0.98} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
            <Avatar name={u.username} uri={u.photoUrl} size={42} />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5 }}>{u.username}</Text>
              {u.wins !== undefined && <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{u.wins}W · {u.losses}L</Text>}
            </View>
            {multi ? <Ionicons name={on ? 'checkmark-circle' : 'ellipse-outline'} size={24} color={on ? colors.primaryLight : colors.textTertiary} /> : <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} />}
          </Press>
        );
      })}
    </View>
  );
}
