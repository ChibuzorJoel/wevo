import React from 'react';
import { Animated, Image, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useLoop } from './Motion';
import { useTheme } from '../theme/ThemeContext';
import { glow } from '../theme/tokens';

const LOGO = require('../../assets/logo.png');

/** The logo with a breathing violet halo */
export function GlowLogo({ size = 120, animate = true }: { size?: number; animate?: boolean }) {
  const { colors } = useTheme();
  const p = useLoop(2200);
  return (
    <View style={{ width: size * 1.7, height: size * 1.7, alignItems: 'center', justifyContent: 'center' }}>
      {animate && <>
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: colors.primary, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.10, 0.28] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.62, 0.95] }) }] }]} />
        <Animated.View style={[StyleSheet.absoluteFill, { borderRadius: size, backgroundColor: colors.glow, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.05, 0.14] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.5, 0.75] }) }] }]} />
      </>}
      <Image source={LOGO} style={[{ width: size, height: size, borderRadius: size * 0.225 }, glow(colors.primary, 0.7, 30)]} />
    </View>
  );
}

export function LogoMark({ size = 36 }: { size?: number }) {
  return <Image source={LOGO} style={{ width: size, height: size, borderRadius: size * 0.225 }} />;
}

/** Slowly drifting violet orbs for hero screens */
export function Aurora() {
  const { colors } = useTheme();
  const a = useLoop(7000), b = useLoop(9000);
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <LinearGradient colors={colors.gradientHero} style={StyleSheet.absoluteFill} />
      <Animated.View style={[styles.orb, { top: -120, left: -90, width: 360, height: 360, backgroundColor: colors.primary, opacity: 0.32, transform: [{ translateX: a.interpolate({ inputRange: [0, 1], outputRange: [0, 70] }) }, { translateY: a.interpolate({ inputRange: [0, 1], outputRange: [0, 50] }) }] }]} />
      <Animated.View style={[styles.orb, { bottom: -140, right: -110, width: 400, height: 400, backgroundColor: colors.primaryDark, opacity: 0.5, transform: [{ translateX: b.interpolate({ inputRange: [0, 1], outputRange: [0, -60] }) }, { translateY: b.interpolate({ inputRange: [0, 1], outputRange: [0, -40] }) }] }]} />
    </View>
  );
}

export function Coin({ size = 16 }: { size?: number }) {
  const { colors } = useTheme();
  return (
    <LinearGradient colors={['#FFE08A', '#F5B83D', '#B8801A']} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
      <Ionicons name="logo-bitcoin" size={size * 0.72} color="#6B4A06" />
    </LinearGradient>
  );
}

const styles = StyleSheet.create({ orb: { position: 'absolute', borderRadius: 999 } });
