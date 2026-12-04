import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, NativeScrollEvent, NativeSyntheticEvent, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Aurora, GlowLogo } from '../src/components/Brand';
import { Button } from '../src/components/Button';
import { Press } from '../src/components/Press';
import { Reveal } from '../src/components/Motion';
import { ServerUrlSheet } from '../src/components/ServerUrlSheet';
import { useTheme } from '../src/theme/ThemeContext';
import { APP_NAME, TAGLINE } from '../src/config';
import { glow, radius } from '../src/theme/tokens';

const SLIDES = [
  { icon: 'flash', title: 'Challenge anyone', text: 'Join game servers, see who is ready to play and send a challenge in one tap.' },
  { icon: 'lock-closed', title: 'Stakes held in escrow', text: 'Both players\' coins are locked safely until the match result is verified.' },
  { icon: 'shield-checkmark', title: 'Moderator-verified wins', text: 'Upload your result screenshot and our moderators confirm the winner — fair play, always.' },
  { icon: 'trophy', title: 'Climb the ranks', text: 'Earn badges, post your victories and build your reputation on your profile.' },
] as const;

export default function Welcome() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const cardW = Math.min(width, 520);
  const [i, setI] = useState(0);
  const [showUrl, setShowUrl] = useState(false);
  const scroller = useRef<ScrollView>(null);
  const x = useRef(new Animated.Value(0)).current;
  const paused = useRef(false);

  useEffect(() => {
    const t = setInterval(() => {
      if (paused.current) return;
      const next = (i + 1) % SLIDES.length;
      scroller.current?.scrollTo({ x: next * cardW, animated: true });
      setI(next);
    }, 4200);
    return () => clearInterval(t);
  }, [i, cardW]);

  const onScroll = Animated.event([{ nativeEvent: { contentOffset: { x } } }], { useNativeDriver: false });
  const onEnd = (e: NativeSyntheticEvent<NativeScrollEvent>) => { setI(Math.round(e.nativeEvent.contentOffset.x / cardW)); setTimeout(() => (paused.current = false), 6000); };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <Aurora />
      <View style={{ flex: 1, paddingTop: insets.top + 8, paddingBottom: insets.bottom + 18, alignItems: 'center' }}>
        <Reveal style={{ alignItems: 'center', marginTop: 4 }}>
          <GlowLogo size={104} />
        </Reveal>
        <Reveal delay={150} style={{ alignItems: 'center', marginTop: -30 }}>
          <Text style={{ color: colors.text, fontSize: 36, fontWeight: '900', letterSpacing: -1 }}>{APP_NAME}</Text>
          <Text style={{ color: colors.primaryLight, fontSize: 15, fontWeight: '800', letterSpacing: 3, marginTop: 4 }}>{TAGLINE.toUpperCase()}</Text>
        </Reveal>

        <View style={{ flex: 1, justifyContent: 'center', width: '100%', alignItems: 'center' }}>
          <View style={{ width: cardW }}>
            <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false} scrollEventThrottle={16} onScroll={onScroll}
              onScrollBeginDrag={() => (paused.current = true)} onMomentumScrollEnd={onEnd}>
              {SLIDES.map((s, idx) => (
                <View key={s.title} style={{ width: cardW, paddingHorizontal: 28, alignItems: 'center' }}>
                  <LinearGradient colors={[colors.primary + '55', colors.primary + '14']} style={[styles.icon, glow(colors.primary, 0.5, 26), { borderColor: colors.primaryLight + '55' }]}>
                    <Ionicons name={s.icon as any} size={34} color={colors.glow} />
                  </LinearGradient>
                  <Text style={{ color: colors.text, fontSize: 24, fontWeight: '800', textAlign: 'center', letterSpacing: -0.4 }}>{s.title}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 15.5, lineHeight: 23, textAlign: 'center', marginTop: 10, maxWidth: 340 }}>{s.text}</Text>
                </View>
              ))}
            </ScrollView>
            <View style={styles.dots}>
              {SLIDES.map((_, d) => {
                const w = x.interpolate({ inputRange: [(d - 1) * cardW, d * cardW, (d + 1) * cardW], outputRange: [8, 26, 8], extrapolate: 'clamp' });
                const o = x.interpolate({ inputRange: [(d - 1) * cardW, d * cardW, (d + 1) * cardW], outputRange: [0.35, 1, 0.35], extrapolate: 'clamp' });
                return <Animated.View key={d} style={{ height: 8, width: w, opacity: o, borderRadius: 4, backgroundColor: colors.primaryLight }} />;
              })}
            </View>
          </View>
        </View>

        <Reveal delay={350} style={{ width: '100%', maxWidth: 440, paddingHorizontal: 24, gap: 12 }}>
          <Button title="Get started" size="lg" iconRight="arrow-forward" onPress={() => router.push('/(auth)/register')} />
          <Button title="I already have an account" size="lg" variant="secondary" onPress={() => router.push('/(auth)/login')} />
          <Press haptic={false} onPress={() => setShowUrl(true)} style={{ alignSelf: 'center', paddingVertical: 6 }}>
            <Text style={{ color: colors.textTertiary, fontSize: 12.5, fontWeight: '600' }}><Ionicons name="server-outline" size={12} /> Server settings</Text>
          </Press>
        </Reveal>
      </View>
      <ServerUrlSheet visible={showUrl} onClose={() => setShowUrl(false)} />
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 22, borderWidth: 1 },
  dots: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6, marginTop: 26 },
});
