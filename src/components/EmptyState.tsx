import React from 'react';
import { Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Button } from './Button';
import { Reveal } from './Motion';
import { useTheme } from '../theme/ThemeContext';
import { font, glow } from '../theme/tokens';

export function EmptyState({ icon = 'sparkles', title, message, action, onAction }: { icon?: keyof typeof Ionicons.glyphMap; title: string; message?: string; action?: string; onAction?: () => void }) {
  const { colors } = useTheme();
  return (
    <Reveal style={{ alignItems: 'center', paddingVertical: 40, paddingHorizontal: 24 }}>
      <LinearGradient colors={[colors.primary + '44', colors.primary + '10']} style={[{ width: 84, height: 84, borderRadius: 28, alignItems: 'center', justifyContent: 'center', marginBottom: 18 }, glow(colors.primary, 0.3, 24)]}>
        <Ionicons name={icon} size={36} color={colors.primaryLight} />
      </LinearGradient>
      <Text style={[font.h3, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
      {!!message && <Text style={[font.body, { color: colors.textSecondary, textAlign: 'center', marginTop: 6, maxWidth: 300 }]}>{message}</Text>}
      {!!action && <View style={{ marginTop: 18, minWidth: 180, alignSelf: "center", alignItems: "center" }}><Button title={action} onPress={onAction} size="md" full={false} /></View>}
    </Reveal>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return <EmptyState icon="cloud-offline" title="Couldn't load this" message={message} action="Try again" onAction={onRetry} />;
}
