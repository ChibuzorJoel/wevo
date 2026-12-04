import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { radius } from '../theme/tokens';

export function Chip({ label, active, onPress, icon, count }: { label: string; active?: boolean; onPress?: () => void; icon?: keyof typeof Ionicons.glyphMap; count?: number }) {
  const { colors } = useTheme();
  return (
    <Press onPress={onPress} scaleTo={0.94} style={[styles.chip, { backgroundColor: active ? colors.primary : colors.surface2, borderColor: active ? colors.primaryLight : colors.border }]}>
      {icon && <Ionicons name={icon} size={14} color={active ? colors.onPrimary : colors.textSecondary} />}
      <Text style={{ color: active ? colors.onPrimary : colors.textSecondary, fontWeight: '700', fontSize: 13 }}>{label}</Text>
      {!!count && <View style={[styles.count, { backgroundColor: active ? 'rgba(255,255,255,0.25)' : colors.primary + '33' }]}><Text style={{ color: active ? colors.onPrimary : colors.primaryLight, fontSize: 11, fontWeight: '800' }}>{count}</Text></View>}
    </Press>
  );
}

/** Small status pill (non-interactive) */
export function Pill({ label, tone = 'primary', icon }: { label: string; tone?: 'primary' | 'success' | 'danger' | 'warning' | 'muted'; icon?: keyof typeof Ionicons.glyphMap }) {
  const { colors } = useTheme();
  const map = { primary: [colors.primary + '26', colors.primaryLight], success: [colors.successSoft, colors.success], danger: [colors.dangerSoft, colors.danger], warning: [colors.warningSoft, colors.warning], muted: [colors.surface3, colors.textSecondary] } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[styles.pill, { backgroundColor: bg }]}>
      {icon && <Ionicons name={icon} size={11} color={fg} />}
      <Text style={{ color: fg, fontSize: 11, fontWeight: '800', letterSpacing: 0.3 }}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: radius.pill, borderWidth: 1 },
  count: { minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: radius.pill, alignSelf: 'flex-start' },
});
