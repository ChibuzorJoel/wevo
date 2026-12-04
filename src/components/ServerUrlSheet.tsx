import React, { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { Input } from './Input';
import { Button } from './Button';
import { defaultBaseUrl, getBaseUrl, setBaseUrl } from '../config';
import { useTheme } from '../theme/ThemeContext';

export function ServerUrlSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { colors } = useTheme();
  const [url, setUrl] = useState(getBaseUrl());
  const [status, setStatus] = useState<{ ok: boolean; msg: string } | null>(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (visible) { setUrl(getBaseUrl()); setStatus(null); } }, [visible]);

  const test = async () => {
    setBusy(true); setStatus(null);
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), 6000);
      const r = await fetch(`${url.replace(/\/+$/, '')}/health`, { signal: ctrl.signal }); clearTimeout(t);
      setStatus(r.ok ? { ok: true, msg: 'Connected — the server is reachable.' } : { ok: false, msg: `Server answered ${r.status}.` });
    } catch { setStatus({ ok: false, msg: "Couldn't reach that address." }); }
    setBusy(false);
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Server settings" subtitle="Where your Wevo backend is running.">
      <Input label="API address" value={url} onChangeText={setUrl} autoCapitalize="none" autoCorrect={false} keyboardType="url" icon="server" placeholder="http://192.168.1.10:5000" hint="On a real phone use your computer's Wi-Fi IP, not localhost." />
      {status && <Text style={{ color: status.ok ? colors.success : colors.danger, fontWeight: '600', marginBottom: 12 }}>{status.msg}</Text>}
      <View style={{ gap: 10, paddingBottom: 8 }}>
        <Button title="Test connection" variant="secondary" icon="pulse" loading={busy} onPress={test} />
        <Button title="Save" onPress={async () => { await setBaseUrl(url); onClose(); }} />
        <Button title="Reset to default" variant="ghost" onPress={async () => { await setBaseUrl(''); setUrl(defaultBaseUrl()); }} />
      </View>
    </Sheet>
  );
}
