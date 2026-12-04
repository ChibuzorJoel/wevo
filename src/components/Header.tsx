import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/tokens';

export function IconButton({ name, onPress, badge, size = 22, tone }: { name: keyof typeof Ionicons.glyphMap; onPress?: () => void; badge?: number; size?: number; tone?: string }) {
  const { colors } = useTheme();
  return (
    <Press onPress={onPress} style={[styles.icon, { backgroundColor: colors.surface2, borderColor: colors.border }]}>
      <Ionicons name={name} size={size} color={tone || colors.text} />
      {!!badge && <View style={[styles.badge, { backgroundColor: colors.danger }]}><Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text></View>}
    </Press>
  );
}

/** Large page title row used on tab screens */
export function TabHeader({ title, subtitle, right }: { title: string; subtitle?: string; right?: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tabHead}>
      <View style={{ flex: 1 }}>
        <Text style={[font.h1, { color: colors.text }]}>{title}</Text>
        {!!subtitle && <Text style={[font.body, { color: colors.textSecondary, marginTop: 2 }]}>{subtitle}</Text>}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>{right}</View>
    </View>
  );
}

/** Stack-screen header with back button */
export function Header({ title, subtitle, right, onBack }: { title: string; subtitle?: string; right?: React.ReactNode; onBack?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.head}>
      <IconButton name="chevron-back" onPress={onBack || (() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/profile')))} />
      <View style={{ flex: 1 }}>
        <Text numberOfLines={1} style={[font.h3, { color: colors.text }]}>{title}</Text>
        {!!subtitle && <Text numberOfLines={1} style={[font.small, { color: colors.textSecondary }]}>{subtitle}</Text>}
      </View>
      <View style={{ flexDirection: 'row', gap: 10 }}>{right}</View>
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <Text style={[font.overline, { color: colors.textTertiary }]}>{title.toUpperCase()}</Text>
      {!!action && <Press haptic={false} onPress={onAction}><Text style={{ color: colors.primaryLight, fontWeight: '700', fontSize: 13 }}>{action}</Text></Press>}
    </View>
  );
}

const styles = StyleSheet.create({
  tabHead: { flexDirection: 'row', alignItems: 'center', paddingTop: 10, paddingBottom: 16, gap: 12 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  badge: { position: 'absolute', top: -5, right: -5, minWidth: 18, height: 18, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  badgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },
  section: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
});
