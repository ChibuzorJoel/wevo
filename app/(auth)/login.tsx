import React, { useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../../src/components/AuthShell';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Press } from '../../src/components/Press';
import { ServerUrlSheet } from '../../src/components/ServerUrlSheet';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { ApiError } from '../../src/api/client';

export default function Login() {
  const { colors } = useTheme();
  const { signIn } = useAuth();
  const [id, setId] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [need2FA, setNeed2FA] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const pwRef = useRef<TextInput>(null);

  const submit = async () => {
    if (!id.trim() || !password) { setError('Enter your email and password.'); return; }
    setBusy(true); setError(null);
    try { await signIn(id.trim(), password, need2FA ? code : undefined); }
    catch (e: any) {
      if (e instanceof ApiError && e.data?.requires2FA) { setNeed2FA(true); setError(code ? e.message : null); }
      else setError(e.message);
    } finally { setBusy(false); }
  };

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to continue your winning streak.">
      <Input label="Email or username" value={id} onChangeText={setId} icon="mail-outline" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="you@example.com" returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} />
      <Input ref={pwRef} label="Password" value={password} onChangeText={setPassword} icon="lock-closed-outline" secureTextEntry placeholder="Your password" returnKeyType={need2FA ? 'next' : 'go'} onSubmitEditing={submit} />
      {need2FA && <Input label="Authenticator code" value={code} onChangeText={(t) => setCode(t.replace(/\D/g, '').slice(0, 6))} icon="shield-checkmark-outline" keyboardType="number-pad" placeholder="6-digit code" hint="Open your authenticator app to get the code." autoFocus />}
      {!!error && <Text style={{ color: colors.danger, fontWeight: '600', marginBottom: 14, marginLeft: 2 }}>{error}</Text>}
      <Button title={need2FA ? 'Verify & sign in' : 'Sign in'} size="lg" loading={busy} onPress={submit} />
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 22, gap: 6 }}>
        <Text style={{ color: colors.textSecondary }}>New here?</Text>
        <Press haptic={false} onPress={() => router.replace('/(auth)/register')}><Text style={{ color: colors.primaryLight, fontWeight: '800' }}>Create an account</Text></Press>
      </View>
      <Press haptic={false} onPress={() => setShowUrl(true)} style={{ alignSelf: 'center', marginTop: 18 }}><Text style={{ color: colors.textTertiary, fontSize: 12.5 }}>Can't connect? Server settings</Text></Press>
      <ServerUrlSheet visible={showUrl} onClose={() => setShowUrl(false)} />
    </AuthShell>
  );
}
