import React from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Aurora, LogoMark } from './Brand';
import { Screen } from './Screen';
import { IconButton } from './Header';
import { Reveal } from './Motion';
import { useTheme } from '../theme/ThemeContext';

export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Aurora />
      <Screen keyboard style={{ backgroundColor: 'transparent' }} contentStyle={{ paddingTop: 12 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 28 }}>
          <IconButton name="chevron-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} />
          <LogoMark size={42} />
        </View>
        <Reveal>
          <Text style={{ color: colors.text, fontSize: 32, fontWeight: '900', letterSpacing: -0.8 }}>{title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: 16, marginTop: 6, marginBottom: 28 }}>{subtitle}</Text>
        </Reveal>
        <Reveal delay={120}>{children}</Reveal>
      </Screen>
    </View>
  );
}
