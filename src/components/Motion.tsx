import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, StyleProp, Text, TextStyle, View, ViewStyle } from 'react-native';
import { useTheme } from '../theme/ThemeContext';

const nd = Platform.OS !== 'web';

/** Fade + rise on mount. Pass `index` for a staggered list entrance. */
export function Reveal({ children, index = 0, delay = 0, style, distance = 16 }: { children: React.ReactNode; index?: number; delay?: number; style?: StyleProp<ViewStyle>; distance?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 480, delay: delay + Math.min(index, 10) * 55, easing: Easing.out(Easing.cubic), useNativeDriver: nd }).start();
  }, [v, index, delay]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [distance, 0] }) }] }]}>{children}</Animated.View>;
}

/** Loops 0→1 forever; used for pulses and shimmer. */
export const useLoop = (duration = 1600, from = 0, to = 1) => {
  const v = useRef(new Animated.Value(from)).current;
  useEffect(() => {
    const a = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: to, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }),
      Animated.timing(v, { toValue: from, duration, easing: Easing.inOut(Easing.sin), useNativeDriver: nd }),
    ]));
    a.start();
    return () => a.stop();
  }, [v, duration, from, to]);
  return v;
};

/** Pulsing green "live" dot */
export function LiveDot({ size = 9, color }: { size?: number; color?: string }) {
  const { colors } = useTheme();
  const c = color || colors.success;
  const p = useLoop(900);
  return (
    <View style={{ width: size * 2.4, height: size * 2.4, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: size * 2.4, height: size * 2.4, borderRadius: size * 1.2, backgroundColor: c, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.45, 0] }), transform: [{ scale: p.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.1] }) }] }} />
      <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: c }} />
    </View>
  );
}

export function Skeleton({ height = 16, width = '100%', radius = 8, style }: { height?: number; width?: number | `${number}%`; radius?: number; style?: StyleProp<ViewStyle> }) {
  const { colors } = useTheme();
  const p = useLoop(900);
  return <Animated.View style={[{ height, width, borderRadius: radius, backgroundColor: colors.surface3, opacity: p.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.8] }) }, style]} />;
}

/** Number that counts up to its value */
export function CountUp({ value, style, format = (n: number) => n.toLocaleString(), duration = 900 }: { value: number; style?: StyleProp<TextStyle>; format?: (n: number) => string; duration?: number }) {
  const v = useRef(new Animated.Value(0)).current;
  const [n, setN] = useState(0);
  useEffect(() => {
    const id = v.addListener(({ value: x }) => setN(Math.round(x)));
    Animated.timing(v, { toValue: value, duration, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
    return () => v.removeListener(id);
  }, [value, v, duration]);
  return <Text style={style}>{format(n)}</Text>;
}

/** Spring-in wrapper for things that appear (badges, bubbles) */
export function Pop({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(v, { toValue: 1, useNativeDriver: nd, friction: 7, tension: 90 }).start(); }, [v]);
  return <Animated.View style={[style, { opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) }] }]}>{children}</Animated.View>;
}
