import React, { useEffect, useRef, useState } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import * as Haptics from 'expo-haptics';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { useLive } from '../context/LiveContext';
import { glow, radius } from '../theme/tokens';

const META: Record<string, { label: string; icon: keyof typeof Ionicons.glyphMap; active: keyof typeof Ionicons.glyphMap }> = {
  profile: { label: 'Profile', icon: 'person-outline', active: 'person' },
  chat: { label: 'Chat', icon: 'chatbubbles-outline', active: 'chatbubbles' },
  servers: { label: 'Servers', icon: 'game-controller-outline', active: 'game-controller' },
  notifications: { label: 'Alerts', icon: 'notifications-outline', active: 'notifications' },
  settings: { label: 'Settings', icon: 'settings-outline', active: 'settings' },
};

/** Floating glass tab bar with a sliding glow pill */
export function TabBar({ state, navigation }: BottomTabBarProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { unreadChats, unreadNotifs } = useLive();
  const [w, setW] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const visible = state.routes.filter((r) => META[r.name]);
  const n = visible.length;
  const slot = w / n;

  useEffect(() => { if (w) Animated.spring(x, { toValue: Math.max(0, visible.findIndex((r) => r.key === state.routes[state.index]?.key)) * slot, useNativeDriver: Platform.OS !== 'web', friction: 9, tension: 80 }).start(); }, [state.index, w, slot, x]);

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      <View onLayout={(e) => setW(e.nativeEvent.layout.width - 16)} style={[styles.bar, { backgroundColor: colors.tabBar, borderColor: colors.borderStrong }, glow(colors.shadow, colors.isDark ? 0.35 : 0.18, 24)]}>
        <View style={{ flexDirection: 'row', padding: 8 }}>
          {!!w && (
            <Animated.View style={[styles.pill, { width: slot, transform: [{ translateX: x }] }]}>
              <LinearGradient colors={[colors.primary + '55', colors.primary + '1A']} style={[StyleSheet.absoluteFill, { borderRadius: radius.lg, borderWidth: 1, borderColor: colors.primaryLight + '55' }]} />
            </Animated.View>
          )}
          {visible.map((route) => {
            const meta = META[route.name];
            const idx = state.routes.indexOf(route); const focused = state.index === idx;
            const badge = route.name === 'chat' ? unreadChats : route.name === 'notifications' ? unreadNotifs : 0;
            return (
              <View key={route.key} style={{ flex: 1 }}><Press haptic={false} scaleTo={0.9} style={styles.item}
                onPress={() => {
                  if (Platform.OS !== 'web') Haptics.selectionAsync().catch(() => {});
                  const ev = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                  if (!focused && !ev.defaultPrevented) navigation.navigate(route.name as never);
                }}>
                <View>
                  <Ionicons name={focused ? meta.active : meta.icon} size={23} color={focused ? colors.primaryLight : colors.textTertiary} />
                  {badge > 0 && <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.bgElevated }]}><Text style={styles.badgeText}>{badge > 9 ? '9+' : badge}</Text></View>}
                </View>
                <Text style={{ fontSize: 10.5, fontWeight: '700', marginTop: 3, color: focused ? colors.primaryLight : colors.textTertiary }}>{meta.label}</Text>
              </Press></View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 14, alignItems: 'center' },
  bar: { width: '100%', maxWidth: 560, borderRadius: radius.xl, borderWidth: 1 },
  pill: { position: 'absolute', top: 8, bottom: 8, left: 8 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 9 },
  badge: { position: 'absolute', top: -5, right: -9, minWidth: 17, height: 17, borderRadius: 9, paddingHorizontal: 3, alignItems: 'center', justifyContent: 'center', borderWidth: 2 },
  badgeText: { color: '#fff', fontSize: 9, fontWeight: '800' },
});
