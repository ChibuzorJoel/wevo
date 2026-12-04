import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { SectionTitle, TabHeader } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Card } from '../../src/components/Card';
import { Press } from '../../src/components/Press';
import { Row } from '../../src/components/Row';
import { Reveal } from '../../src/components/Motion';
import { CoinText } from '../../src/components/CoinText';
import { ThemePicker } from '../../src/components/ThemePicker';
import { Confirm } from '../../src/components/Dialogs';
import { useAuth } from '../../src/context/AuthContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { useSettings } from '../../src/hooks/useSettings';

export default function SettingsTab() {
  const { colors } = useTheme();
  const { user, signOut, isStaff } = useAuth();
  const [logout, setLogout] = useState(false);
  const st = useSettings();

  return (
    <Screen tabBar>
      <TabHeader title="Settings" />
      <Reveal>
        <Card onPress={() => router.push('/(tabs)/profile')} glowing gradient>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
            <Avatar name={user?.username} uri={user?.photoUrl} size={60} ring />
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontSize: 19, fontWeight: '900' }}>{user?.username}</Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 1 }}>{user?.email}</Text>
              <View style={{ marginTop: 6 }}><CoinText value={user?.coinBalance || 0} size={14} /></View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </View>
        </Card>
      </Reveal>

      <SectionTitle title="Account" />
      <Reveal index={1}><Card padded={false}>
        <Row icon="person" title="Profile settings" subtitle="Photo, username and bio" onPress={() => router.push('/edit-profile')} />
        <Row icon="wallet" title="Coin wallet" subtitle="Deposit, withdraw and transfer" onPress={() => router.push('/wallet')} tint={colors.warning} />
        <Row icon="shield-checkmark" title="Security" subtitle="PIN, two-factor and biometrics" onPress={() => router.push('/settings/security')} tint={colors.success} last />
      </Card></Reveal>

      <SectionTitle title="Preferences" />
      <Reveal index={2}><Card padded={false}>
        <Row icon="notifications" title="Notification settings" subtitle="Choose what you get alerted about" onPress={() => router.push('/settings/notifications')} />
        <Row icon="lock-closed" title="Privacy settings" subtitle="Visibility, challenges and blocked players" onPress={() => router.push('/settings/privacy')} />
        <Row icon="game-controller" title="Server preferences" subtitle="Ready alerts and auto-join" onPress={() => router.push('/settings/server')} last />
      </Card></Reveal>

      <SectionTitle title="Theme" />
      <Reveal index={3}><ThemePicker current={st.data?.settings.theme} onPick={(t) => st.update({ theme: t }, (s) => ({ ...s, theme: t }))} /></Reveal>

      {isStaff && (<>
        <SectionTitle title="Staff" />
        <Reveal index={4}><Card padded={false}><Row icon="shield" title="Moderator panel" subtitle="Verify results, reports and payouts" onPress={() => router.push('/moderation')} tint={colors.danger} last /></Card></Reveal>
      </>)}

      <SectionTitle title="Support" />
      <Reveal index={5}><Card padded={false}>
        <Row icon="help-buoy" title="Help & support" subtitle="How it works, fair play and contact" onPress={() => router.push('/settings/help')} last />
      </Card></Reveal>

      <View style={{ marginTop: 24 }}>
        <Card padded={false}><Row icon="log-out" title="Log out" danger chevron={false} onPress={() => setLogout(true)} last /></Card>
      </View>
      <Text style={{ color: colors.textTertiary, textAlign: 'center', marginTop: 20, fontSize: 12 }}>Wevo v1.0.0</Text>

      <Confirm visible={logout} onClose={() => setLogout(false)} title="Log out?" message="You'll need to sign in again to play." confirmLabel="Log out" danger onConfirm={async () => { setLogout(false); await signOut(); router.replace('/'); }} />
    </Screen>
  );
}
