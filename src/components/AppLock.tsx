// Optional biometric lock (Settings → Security → Face ID / fingerprint). Client-side only.
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Platform, Text, View } from 'react-native';
import * as LocalAuth from 'expo-local-authentication';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';
import { Aurora, GlowLogo } from './Brand';
import { storage } from '../utils/storage';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';

export const biometricAvailable = async () => {
  if (Platform.OS === 'web') return false;
  try { return (await LocalAuth.hasHardwareAsync()) && (await LocalAuth.isEnrolledAsync()); } catch { return false; }
};
export const biometricEnabled = async () => (await storage.get('biometric_lock')) === '1';
export const setBiometricEnabled = (on: boolean) => (on ? storage.set('biometric_lock', '1') : storage.remove('biometric_lock'));

export function AppLock() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [locked, setLocked] = useState(false);

  const unlock = useCallback(async () => {
    try {
      const r = await LocalAuth.authenticateAsync({ promptMessage: 'Unlock Wevo', fallbackLabel: 'Use passcode' });
      if (r.success) setLocked(false);
    } catch { setLocked(false); }
  }, []);

  useEffect(() => {
    if (!user || Platform.OS === 'web') { setLocked(false); return; }
    (async () => { if ((await biometricEnabled()) && (await biometricAvailable())) { setLocked(true); unlock(); } })();
    let last = Date.now();
    const sub = AppState.addEventListener('change', async (s) => {
      if (s === 'background') last = Date.now();
      if (s === 'active' && Date.now() - last > 30000 && (await biometricEnabled()) && (await biometricAvailable())) { setLocked(true); unlock(); }
    });
    return () => sub.remove();
  }, [user?.id, unlock]);

  if (!locked) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center', padding: 32, zIndex: 1000 }}>
      <Aurora />
      <GlowLogo size={100} />
      <Text style={{ color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 6 }}>Wevo is locked</Text>
      <Text style={{ color: colors.textSecondary, marginBottom: 24 }}>Verify it's you to continue</Text>
      <View style={{ width: 240 }}><Button title="Unlock" icon="finger-print" onPress={unlock} /></View>
    </View>
  );
}
