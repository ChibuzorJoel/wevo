import React from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { assetUrl } from '../config';
import { initials } from '../utils/format';
import { useTheme } from '../theme/ThemeContext';

export function Avatar({ name, uri, size = 44, online, ring, ready }: { name?: string; uri?: string | null; size?: number; online?: boolean; ring?: boolean; ready?: boolean }) {
  const { colors } = useTheme();
  const src = assetUrl(uri);
  const r = size / 2;
  return (
    <View style={{ width: size, height: size }}>
      <View style={[{ width: size, height: size, borderRadius: r, overflow: 'hidden' }, ring && { borderWidth: 2, borderColor: colors.primaryLight, padding: 1.5 }]}>
        {src ? <Image source={{ uri: src }} style={{ width: '100%', height: '100%', borderRadius: r }} /> : (
          <LinearGradient colors={[colors.primaryLight, colors.primaryDark]} style={styles.fill}>
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: size * 0.36 }}>{initials(name)}</Text>
          </LinearGradient>
        )}
      </View>
      {(online || ready) && <View style={[styles.dot, { backgroundColor: colors.success, borderColor: colors.bg, width: size * 0.28, height: size * 0.28, borderRadius: size * 0.14 }]} />}
    </View>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  dot: { position: 'absolute', right: 0, bottom: 0, borderWidth: 2 },
});
