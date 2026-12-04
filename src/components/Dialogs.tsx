import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Sheet } from './Sheet';
import { Button } from './Button';
import { Input } from './Input';
import { Press } from './Press';
import { assetUrl } from '../config';
import { useTheme } from '../theme/ThemeContext';
import { font } from '../theme/tokens';

/** Confirmation sheet (replaces Alert for a consistent look on every platform) */
export function Confirm({ visible, title, message, confirmLabel = 'Confirm', danger, loading, onConfirm, onClose }: { visible: boolean; title: string; message?: string; confirmLabel?: string; danger?: boolean; loading?: boolean; onConfirm: () => void; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} scroll={false}>
      {!!message && <Text style={[font.body, { color: colors.textSecondary, marginBottom: 18 }]}>{message}</Text>}
      <View style={{ gap: 10, paddingBottom: 6 }}>
        <Button title={confirmLabel} variant={danger ? 'danger' : 'primary'} loading={loading} onPress={onConfirm} />
        <Button title="Cancel" variant="secondary" onPress={onClose} />
      </View>
    </Sheet>
  );
}

export interface Action { label: string; icon?: keyof typeof Ionicons.glyphMap; onPress: () => void; danger?: boolean; hint?: string }
export function ActionSheet({ visible, title, subtitle, actions, onClose }: { visible: boolean; title?: string; subtitle?: string; actions: Action[]; onClose: () => void }) {
  const { colors } = useTheme();
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle={subtitle} scroll={false}>
      <View style={{ gap: 8, paddingBottom: 6 }}>
        {actions.map((a) => (
          <Press key={a.label} onPress={() => { onClose(); setTimeout(a.onPress, 220); }} style={[styles.action, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {a.icon && <View style={[styles.aIcon, { backgroundColor: (a.danger ? colors.danger : colors.primary) + '22' }]}><Ionicons name={a.icon} size={19} color={a.danger ? colors.danger : colors.primaryLight} /></View>}
            <View style={{ flex: 1 }}>
              <Text style={{ color: a.danger ? colors.danger : colors.text, fontSize: 15.5, fontWeight: '700' }}>{a.label}</Text>
              {!!a.hint && <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 2 }}>{a.hint}</Text>}
            </View>
          </Press>
        ))}
      </View>
    </Sheet>
  );
}

/** PIN entry with dots + keypad-free text input (works with the OS number pad) */
export function PinSheet({ visible, title = 'Enter your PIN', error, loading, onSubmit, onClose }: { visible: boolean; title?: string; error?: string | null; loading?: boolean; onSubmit: (pin: string) => void; onClose: () => void }) {
  const [pin, setPin] = useState('');
  useEffect(() => { if (!visible) setPin(''); }, [visible]);
  return (
    <Sheet visible={visible} onClose={onClose} title={title} subtitle="Your PIN protects withdrawals and transfers." scroll={false}>
      <Input value={pin} onChangeText={(t) => setPin(t.replace(/\D/g, '').slice(0, 6))} keyboardType="number-pad" secureTextEntry maxLength={6} icon="keypad" placeholder="••••" error={error} autoFocus />
      <View style={{ paddingBottom: 6 }}><Button title="Continue" disabled={pin.length < 4} loading={loading} onPress={() => onSubmit(pin)} /></View>
    </Sheet>
  );
}

export function ImageViewer({ uri, onClose }: { uri?: string | null; onClose: () => void }) {
  if (!uri) return null;
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.viewer} onPress={onClose}>
        <Image source={{ uri: assetUrl(uri) }} style={{ width: '100%', height: '82%' }} resizeMode="contain" />
        <View style={styles.vClose}><Ionicons name="close" size={24} color="#fff" /></View>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  action: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 16, borderWidth: 1 },
  aIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.94)', alignItems: 'center', justifyContent: 'center' },
  vClose: { position: 'absolute', top: 54, right: 20, width: 42, height: 42, borderRadius: 21, backgroundColor: 'rgba(255,255,255,0.14)', alignItems: 'center', justifyContent: 'center' },
});
