import React from 'react';
import { Screen } from '../../src/components/Screen';
import { Header } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { Row } from '../../src/components/Row';
import { Skeleton } from '../../src/components/Motion';
import { useSettings } from '../../src/hooks/useSettings';
import { useTheme } from '../../src/theme/ThemeContext';

const ITEMS = [
  { k: 'matchInvites', icon: 'flash', title: 'Match invites', sub: 'Challenges and stake offers sent to you' },
  { k: 'playerReady', icon: 'radio-button-on', title: 'Player ready alerts', sub: 'When someone in your servers is ready to play' },
  { k: 'coinAlerts', icon: 'cash', title: 'Coin alerts', sub: 'Deposits, transfers, withdrawals and winnings' },
  { k: 'results', icon: 'trophy', title: 'Match results', sub: 'Moderator decisions and badges' },
  { k: 'social', icon: 'heart', title: 'Social activity', sub: 'Likes, comments, shares and new followers' },
  { k: 'serverEvents', icon: 'calendar', title: 'Server events', sub: 'New tournaments and event reminders' },
] as const;

export default function NotificationSettings() {
  const st = useSettings(); const { colors } = useTheme();
  const n = st.data?.settings.notifications;
  return (
    <Screen header={<Header title="Notifications" subtitle="Push and in-app alerts" />}>
      {!n ? <Skeleton height={300} radius={20} /> : (
        <Card padded={false}>
          {ITEMS.map((it, i) => (
            <Row key={it.k} icon={it.icon as any} title={it.title} subtitle={it.sub} toggle={n[it.k]} tint={colors.primaryLight} last={i === ITEMS.length - 1}
              onToggle={(v) => st.update({ notifications: { [it.k]: v } }, (s) => ({ ...s, notifications: { ...s.notifications, [it.k]: v } }))} />
          ))}
        </Card>
      )}
    </Screen>
  );
}
