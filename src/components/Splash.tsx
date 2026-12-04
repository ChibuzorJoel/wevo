import React from 'react';
import { Text, View } from 'react-native';
import { Aurora, GlowLogo } from './Brand';
import { useTheme } from '../theme/ThemeContext';
import { APP_NAME } from '../config';

export function Splash() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.bg }}>
      <Aurora />
      <GlowLogo size={116} />
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '800', letterSpacing: 1, marginTop: -8 }}>{APP_NAME}</Text>
    </View>
  );
}
