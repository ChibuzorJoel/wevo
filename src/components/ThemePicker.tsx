import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Press } from './Press';
import { useTheme, ThemePref } from '../theme/ThemeContext';
import { palettes } from '../theme/tokens';

const OPTIONS: { id: ThemePref; label: string; swatch?: 'dark' | 'light' | 'gold'; icon?: keyof typeof Ionicons.glyphMap }[] = [
  { id: 'dark', label: 'Dark', swatch: 'dark' }, { id: 'light', label: 'Light', swatch: 'light' }, { id: 'gold', label: 'Gold', swatch: 'gold' }, { id: 'system', label: 'Auto', icon: 'phone-portrait' },
];

export function ThemePicker({ current, onPick }: { current?: string; onPick: (t: ThemePref) => void }) {
  const { colors, pref, setPref } = useTheme();
  const active = current || pref;
  return (
    <View style={{ flexDirection: 'row', gap: 10 }}>
      {OPTIONS.map((o) => {
        const on = active === o.id; const p = o.swatch ? palettes[o.swatch] : null;
        return (
          <Press key={o.id} style={{ flex: 1 }} onPress={() => { setPref(o.id); onPick(o.id); }}>
            <View style={{ borderRadius: 18, borderWidth: 2, borderColor: on ? colors.primaryLight : colors.border, backgroundColor: colors.surface, padding: 8, alignItems: 'center' }}>
              <View style={{ width: '100%', aspectRatio: 1, borderRadius: 12, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
                {p ? (
                  <LinearGradient colors={[p.bgElevated, p.bg]} style={{ flex: 1, width: '100%', padding: 8, justifyContent: 'flex-end' }}>
                    <View style={{ height: 8, borderRadius: 4, backgroundColor: p.surface3, marginBottom: 5 }} />
                    <View style={{ height: 14, borderRadius: 7 }}><LinearGradient colors={p.gradientPrimary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ flex: 1, borderRadius: 7 }} /></View>
                  </LinearGradient>
                ) : <Ionicons name={o.icon!} size={26} color={colors.textSecondary} />}
              </View>
              <Text style={{ color: on ? colors.primaryLight : colors.textSecondary, fontWeight: '800', fontSize: 13, marginTop: 8, marginBottom: 2 }}>{o.label}</Text>
              {on && <View style={{ position: 'absolute', top: 6, right: 6, width: 20, height: 20, borderRadius: 10, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="checkmark" size={13} color="#fff" /></View>}
            </View>
          </Press>
        );
      })}
    </View>
  );
}
