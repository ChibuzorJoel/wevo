import React from 'react';
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Press } from './Press';
import { useTheme } from '../theme/ThemeContext';
import { glow, radius } from '../theme/tokens';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success' | 'soft';
interface Props {
  title: string; onPress?: () => void; variant?: Variant; icon?: keyof typeof Ionicons.glyphMap; iconRight?: keyof typeof Ionicons.glyphMap;
  loading?: boolean; disabled?: boolean; size?: 'sm' | 'md' | 'lg'; style?: StyleProp<ViewStyle>; full?: boolean;
}

export function Button({ title, onPress, variant = 'primary', icon, iconRight, loading, disabled, size = 'md', style, full = true }: Props) {
  const { colors } = useTheme();
  const h = size === 'sm' ? 38 : size === 'lg' ? 56 : 48;
  const fs = size === 'sm' ? 13 : size === 'lg' ? 17 : 15;
  const isPrimary = variant === 'primary';
  const bg = variant === 'secondary' ? colors.surface2 : variant === 'danger' ? colors.danger : variant === 'success' ? colors.success
    : variant === 'soft' ? colors.primary + '22' : 'transparent';
  const fg = isPrimary || variant === 'danger' || variant === 'success' ? (variant === 'primary' ? colors.onPrimary : '#fff')
    : variant === 'soft' ? colors.primaryLight : variant === 'ghost' ? colors.primaryLight : colors.text;

  const inner = (
    <View style={[styles.row, { height: h, paddingHorizontal: size === 'sm' ? 14 : 20 }]}>
      {loading ? <ActivityIndicator color={fg} /> : (
        <>
          {icon && <Ionicons name={icon} size={fs + 3} color={fg} />}
          <Text style={{ color: fg, fontSize: fs, fontWeight: '700', letterSpacing: 0.2 }} numberOfLines={1}>{title}</Text>
          {iconRight && <Ionicons name={iconRight} size={fs + 3} color={fg} />}
        </>
      )}
    </View>
  );

  return (
    <Press onPress={loading || disabled ? undefined : onPress} disabled={disabled} style={[{ alignSelf: full ? 'stretch' : 'flex-start', borderRadius: radius.lg }, isPrimary && !disabled && glow(colors.primary, 0.45, 16), style]}>
      {isPrimary ? (
        <LinearGradient colors={colors.gradientPrimary} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.base, { borderRadius: radius.lg }]}>{inner}</LinearGradient>
      ) : (
        <View style={[styles.base, { backgroundColor: bg, borderRadius: radius.lg, borderWidth: variant === 'secondary' ? 1 : 0, borderColor: colors.border }]}>{inner}</View>
      )}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
});
