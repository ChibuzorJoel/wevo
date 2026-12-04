import React, { useState } from 'react';
import { Linking, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { Header, SectionTitle } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { Press } from '../../src/components/Press';
import { Row } from '../../src/components/Row';
import { ServerUrlSheet } from '../../src/components/ServerUrlSheet';
import { useTheme } from '../../src/theme/ThemeContext';
import { getBaseUrl } from '../../src/config';

const FAQ = [
  { q: 'How does a match work?', a: 'Join a server, find a player who is ready (or send an offer in chat), agree a stake, then play. Both stakes are locked in escrow when the offer is accepted.' },
  { q: 'How do I get paid when I win?', a: 'After the game, declare the winner and upload a screenshot of the result. A moderator verifies it and the prize (2× the stake) is added to your wallet.' },
  { q: 'What if we disagree on the result?', a: 'Tap Dispute in the chat. A moderator reviews the screenshots and the chat history and makes the final call.' },
  { q: 'Can I get a refund?', a: 'If a match is cancelled, voided or ruled a draw, both stakes are returned automatically.' },
  { q: 'How do I stay safe?', a: 'Set a wallet PIN and turn on two-factor authentication in Settings → Security. Never share your password or codes.' },
];

export default function Help() {
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(0);
  const [url, setUrl] = useState(false);
  return (
    <Screen header={<Header title="Help & support" />}>
      <SectionTitle title="How it works" />
      {FAQ.map((f, i) => (
        <Card key={f.q} onPress={() => setOpen(open === i ? null : i)} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15.5, flex: 1 }}>{f.q}</Text>
            <Ionicons name={open === i ? 'chevron-up' : 'chevron-down'} size={18} color={colors.textTertiary} />
          </View>
          {open === i && <Text style={{ color: colors.textSecondary, marginTop: 10, lineHeight: 21, fontSize: 14.5 }}>{f.a}</Text>}
        </Card>
      ))}
      <SectionTitle title="Contact" />
      <Card padded={false}>
        <Row icon="mail" title="Email support" subtitle="support@wevo.com" onPress={() => Linking.openURL('mailto:support@wevo.com')} />
        <Row icon="server" title="Server connection" subtitle={getBaseUrl()} onPress={() => setUrl(true)} last />
      </Card>
      <ServerUrlSheet visible={url} onClose={() => setUrl(false)} />
    </Screen>
  );
}
