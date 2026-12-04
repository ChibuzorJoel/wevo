import React from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';

interface Props {
  icon?: keyof typeof Ionicons.glyphMap; title: string; subtitle?: string; onPress?: () => void; value?: string; danger?: boolean;
  toggle?: boolean; onToggle?: (v: boolean) => void; chevron?: boolean; tint?: string; right?: React.ReactNode; last?: boolean;
}

export function Row({ icon, title, subtitle, onPress, value, danger, toggle, onToggle, chevron = true, tint, right, last }: Props) {
  const { colors } = useTheme();
  const c = danger ? colors.danger : tint || colors.primaryLight;
  const content = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}>
      {icon && <View style={[styles.icon, { backgroundColor: c + '1F' }]}><Ionicons name={icon} size={19} color={c} /></View>}
      <View style={{ flex: 1 }}>
        <Text style={{ color: danger ? colors.danger : colors.text, fontSize: 15.5, fontWeight: '600' }}>{title}</Text>
        {!!subtitle && <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>{subtitle}</Text>}
      </View>
      {!!value && <Text style={{ color: colors.textSecondary, fontSize: 14, fontWeight: '600' }}>{value}</Text>}
      {right}
      {toggle !== undefined ? (
        <Switch value={toggle} onValueChange={onToggle} trackColor={{ false: colors.surface3, true: colors.primary }} thumbColor="#fff" ios_backgroundColor={colors.surface3} />
      ) : onPress && chevron ? <Ionicons name="chevron-forward" size={18} color={colors.textTertiary} /> : null}
    </View>
  );
  return onPress ? <Press onPress={onPress} scaleTo={0.985} haptic={false}>{content}</Press> : content;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 13, paddingHorizontal: 16 },
  icon: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
