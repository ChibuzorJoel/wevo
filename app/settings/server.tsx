import React from 'react';
import { Screen } from '../../src/components/Screen';
import { Header } from '../../src/components/Header';
import { Card } from '../../src/components/Card';
import { Row } from '../../src/components/Row';
import { Skeleton } from '../../src/components/Motion';
import { useSettings } from '../../src/hooks/useSettings';

export default function ServerPrefs() {
  const st = useSettings();
  const p = st.data?.settings.serverPrefs;
  return (
    <Screen header={<Header title="Server preferences" />}>
      {!p ? <Skeleton height={140} radius={20} /> : (
        <Card padded={false}>
          <Row icon="flash" title="Show ready alerts" subtitle="Get notified when players in your servers are ready" toggle={p.showReadyAlerts}
            onToggle={(v) => st.update({ serverPrefs: { showReadyAlerts: v } }, (s) => ({ ...s, serverPrefs: { ...s.serverPrefs, showReadyAlerts: v } }))} />
          <Row icon="enter" title="Auto-join public servers" subtitle="Join public servers automatically when you tap them" toggle={p.autoJoinPublic} last
            onToggle={(v) => st.update({ serverPrefs: { autoJoinPublic: v } }, (s) => ({ ...s, serverPrefs: { ...s.serverPrefs, autoJoinPublic: v } }))} />
        </Card>
      )}
    </Screen>
  );
}
