import React from 'react';
import { StyleProp, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../theme/ThemeContext';
import { glow, radius } from '../theme/tokens';
import { Press } from './Press';

interface Props { children: React.ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void; glowing?: boolean; gradient?: boolean; padded?: boolean }

export function Card({ children, style, onPress, glowing, gradient, padded = true }: Props) {
  const { colors } = useTheme();
  const base: ViewStyle = { borderRadius: radius.lg, borderWidth: 1, borderColor: glowing ? colors.borderStrong : colors.border, overflow: 'hidden', backgroundColor: colors.surface, ...(glowing ? glow(colors.shadow, 0.28, 20) : {}) };
  const body = gradient ? (
    <LinearGradient colors={colors.gradientCard} style={[padded && { padding: 16 }]}>{children}</LinearGradient>
  ) : <View style={padded ? { padding: 16 } : undefined}>{children}</View>;
  return onPress ? <Press onPress={onPress} style={[base, style]}>{body}</Press> : <View style={[base, style]}>{body}</View>;
}
