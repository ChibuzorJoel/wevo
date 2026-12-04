import React from 'react';
import { Text, TextStyle, View } from 'react-native';
import { Coin } from './Brand';
import { useTheme } from '../theme/ThemeContext';

export function CoinText({ value, size = 15, color, weight = '800', prefix = '' }: { value: number; size?: number; color?: string; weight?: TextStyle['fontWeight']; prefix?: string }) {
  const { colors } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <Coin size={size + 2} />
      <Text style={{ color: color || colors.text, fontSize: size, fontWeight: weight }}>{prefix}{value.toLocaleString()}</Text>
    </View>
  );
}
