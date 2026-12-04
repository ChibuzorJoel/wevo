import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Card } from './Card';
import { Pill } from './Chip';
import { Button } from './Button';
import { LiveDot } from './Motion';
import { useTheme } from '../theme/ThemeContext';
import { gameIcon, gameLabel } from '../utils/format';
import type { ServerT } from '../api/types';

export function ServerCard({ s, onOpen, onJoin, joining }: { s: ServerT; onOpen: () => void; onJoin: () => void; joining?: boolean }) {
  const { colors } = useTheme();
  const tone = s.status === 'full' ? 'danger' : s.status === 'in_game' ? 'warning' : 'success';
  return (
    <Card onPress={onOpen} style={{ marginBottom: 12 }} padded={false}>
      <View style={{ padding: 14 }}>
        <View style={{ flexDirection: 'row', gap: 14 }}>
          <LinearGradient colors={[colors.primary + '66', colors.primaryDark + '44']} style={{ width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.primaryLight + '44' }}>
            <Ionicons name={gameIcon(s.gameType)} size={26} color={colors.glow} />
          </LinearGradient>
          <View style={{ flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Text numberOfLines={1} style={{ color: colors.text, fontSize: 17, fontWeight: '800', flexShrink: 1 }}>{s.name}</Text>
              {!s.isPublic && <Ionicons name="lock-closed" size={14} color={colors.textTertiary} />}
            </View>
            <Text style={{ color: colors.primaryLight, fontSize: 12.5, fontWeight: '700', marginTop: 2 }}>{gameLabel(s.gameType)}</Text>
            {!!s.description && <Text numberOfLines={2} style={{ color: colors.textSecondary, fontSize: 13.5, marginTop: 4, lineHeight: 19 }}>{s.description}</Text>}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 14, gap: 10 }}>
          <Pill label={s.status === 'full' ? 'FULL' : s.status === 'in_game' ? `${s.liveGames} LIVE` : 'ACTIVE'} tone={tone} />
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name="people" size={14} color={colors.textTertiary} />
            <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>{s.memberCount}/{s.maxPlayers}</Text>
          </View>
          {s.liveGames > 0 && <LiveDot size={6} />}
          <View style={{ flex: 1 }} />
          {s.isMember ? <Pill label={s.isOwner ? 'OWNER' : 'JOINED'} tone="primary" icon="checkmark" /> : <View style={{ width: 96 }}><Button title="Join" size="sm" disabled={s.isFull} loading={joining} onPress={onJoin} /></View>}
        </View>
      </View>
    </Card>
  );
}
