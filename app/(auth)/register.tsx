import React, { useMemo, useRef, useState } from 'react';
import { Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { AuthShell } from '../../src/components/AuthShell';
import { Input } from '../../src/components/Input';
import { Button } from '../../src/components/Button';
import { Press } from '../../src/components/Press';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';

const strength = (p: string) => {
  let s = 0;
  if (p.length >= 6) s++; if (p.length >= 10) s++; if (/[A-Z]/.test(p) && /[a-z]/.test(p)) s++; if (/\d/.test(p) && /[^A-Za-z0-9]/.test(p)) s++;
  return s;
};

export default function Register() {
  const { colors } = useTheme();
  const { signUp } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const emailRef = useRef<TextInput>(null); const pwRef = useRef<TextInput>(null);
  const st = useMemo(() => strength(password), [password]);
  const stColor = [colors.danger, colors.danger, colors.warning, colors.success, colors.success][st];

  const submit = async () => {
    const e: Record<string, string> = {};
    if (!/^[A-Za-z0-9_.]{3,30}$/.test(username)) e.username = '3–30 letters, numbers, dots or underscores.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) e.email = 'Enter a valid email address.';
    if (password.length < 6) e.password = 'At least 6 characters.';
    setErrors(e); setFormError(null);
    if (Object.keys(e).length) return;
    setBusy(true);
    try { await signUp(username.trim(), email.trim(), password); }
    catch (err: any) { setFormError(err.message); }
    finally { setBusy(false); }
  };

  return (
    <AuthShell title="Create account" subtitle="Join the arena — it takes less than a minute.">
      <Input label="Username" value={username} onChangeText={setUsername} icon="person-outline" autoCapitalize="none" autoCorrect={false} placeholder="ShadowGamer" error={errors.username} returnKeyType="next" onSubmitEditing={() => emailRef.current?.focus()} />
      <Input ref={emailRef} label="Email" value={email} onChangeText={setEmail} icon="mail-outline" autoCapitalize="none" autoCorrect={false} keyboardType="email-address" placeholder="you@example.com" error={errors.email} returnKeyType="next" onSubmitEditing={() => pwRef.current?.focus()} />
      <Input ref={pwRef} label="Password" value={password} onChangeText={setPassword} icon="lock-closed-outline" secureTextEntry placeholder="Create a password" error={errors.password} returnKeyType="go" onSubmitEditing={submit} />
      {password.length > 0 && (
        <View style={{ flexDirection: 'row', gap: 6, marginTop: -4, marginBottom: 18 }}>
          {[0, 1, 2, 3].map((i) => <View key={i} style={{ flex: 1, height: 4, borderRadius: 2, backgroundColor: i < st ? stColor : colors.surface3 }} />)}
        </View>
      )}
      {!!formError && <Text style={{ color: colors.danger, fontWeight: '600', marginBottom: 14 }}>{formError}</Text>}
      <Button title="Create account" size="lg" loading={busy} onPress={submit} />
      <Text style={{ color: colors.textTertiary, fontSize: 12, textAlign: 'center', marginTop: 14, lineHeight: 18 }}>By continuing you agree to play fair and accept moderator rulings on disputed matches.</Text>
      <View style={{ flexDirection: 'row', justifyContent: 'center', marginTop: 20, gap: 6 }}>
        <Text style={{ color: colors.textSecondary }}>Already a player?</Text>
        <Press haptic={false} onPress={() => router.replace('/(auth)/login')}><Text style={{ color: colors.primaryLight, fontWeight: '800' }}>Sign in</Text></Press>
      </View>
    </AuthShell>
  );
}
