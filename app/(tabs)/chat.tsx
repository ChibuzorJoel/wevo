import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Screen } from '../../src/components/Screen';
import { IconButton, TabHeader } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Card } from '../../src/components/Card';
import { Press } from '../../src/components/Press';
import { Input } from '../../src/components/Input';
import { Pill } from '../../src/components/Chip';
import { Reveal, Skeleton } from '../../src/components/Motion';
import { EmptyState, ErrorState } from '../../src/components/EmptyState';
import { Sheet } from '../../src/components/Sheet';
import { Button } from '../../src/components/Button';
import { UserPicker } from '../../src/components/UserPicker';
import { useToast } from '../../src/components/Toast';
import { api } from '../../src/api/client';
import { openChatWith } from '../../src/api/actions';
import { useQuery } from '../../src/hooks/useQuery';
import { useLiveEvent, useLive } from '../../src/context/LiveContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { timeAgo } from '../../src/utils/format';
import type { Conversation, MiniUser } from '../../src/api/types';

export default function ChatTab() {
  const { colors } = useTheme();
  const toast = useToast();
  const { refreshCounts } = useLive();
  const [q, setQ] = useState('');
  const [newChat, setNewChat] = useState(false);
  const [group, setGroup] = useState(false);
  const [members, setMembers] = useState<MiniUser[]>([]);
  const [groupName, setGroupName] = useState('');
  const [busy, setBusy] = useState(false);

  const list = useQuery(() => api.get<{ conversations: Conversation[] }>('/conversations'));
  useLiveEvent('conversation:update', () => { list.reload(); });

  const rows = useMemo(() => (list.data?.conversations || []).filter((c) => c.name.toLowerCase().includes(q.toLowerCase())), [list.data, q]);

  const startDirect = async (u: MiniUser) => {
    if (group) { setMembers((m) => (m.some((x) => x.id === u.id) ? m.filter((x) => x.id !== u.id) : [...m, u])); return; }
    try { const id = await openChatWith(u.id); setNewChat(false); router.push(`/chat/${id}`); } catch (e: any) { toast.show({ title: "Can't start chat", message: e.message, type: 'error' }); }
  };
  const createGroup = async () => {
    setBusy(true);
    try { const r = await api.post<{ conversation: Conversation }>('/conversations', { name: groupName.trim(), userIds: members.map((m) => m.id) }); setNewChat(false); setGroup(false); setMembers([]); setGroupName(''); router.push(`/chat/${r.conversation.id}`); }
    catch (e: any) { toast.show({ title: 'Could not create group', message: e.message, type: 'error' }); } finally { setBusy(false); }
  };

  return (
    <Screen tabBar refreshing={list.refreshing} onRefresh={() => { list.refresh(); refreshCounts(); }}>
      <TabHeader title="Chat" subtitle="Negotiate stakes and share results" right={<IconButton name="create-outline" onPress={() => setNewChat(true)} />} />
      <Input value={q} onChangeText={setQ} icon="search" placeholder="Search conversations" />

      {list.loading ? [0, 1, 2, 3].map((i) => <Skeleton key={i} height={74} radius={20} style={{ marginBottom: 10 }} />)
        : list.error ? <ErrorState message={list.error} onRetry={list.reload} />
        : !rows.length ? <EmptyState icon="chatbubbles" title={q ? 'No matches' : 'No conversations yet'} message={q ? 'Try a different name.' : 'Message a player to agree on a game and a coin stake.'} action={q ? undefined : 'Start a chat'} onAction={() => setNewChat(true)} />
        : rows.map((c, i) => (
          <Reveal key={c.id} index={i}>
            <Card onPress={() => router.push(`/chat/${c.id}`)} style={{ marginBottom: 10 }} padded={false}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
                {c.isGroup ? (
                  <View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="people" size={24} color={colors.primaryLight} /></View>
                ) : <Avatar name={c.name} uri={c.photoUrl} size={52} />}
                <View style={{ flex: 1 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontWeight: c.unread ? '800' : '700', fontSize: 16, flexShrink: 1 }}>{c.name}</Text>
                    {c.activeGame && <Pill label={c.activeGame.stakeAmount ? `${c.activeGame.stakeAmount} LIVE` : 'LIVE'} tone="success" icon="flash" />}
                  </View>
                  <Text numberOfLines={1} style={{ color: c.unread ? colors.text : colors.textSecondary, fontSize: 14, marginTop: 3, fontWeight: c.unread ? '600' : '400' }}>{c.lastMessage?.text || 'Say hi 👋'}</Text>
                </View>
                <View style={{ alignItems: 'flex-end', gap: 6 }}>
                  <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{c.lastMessage?.at ? timeAgo(c.lastMessage.at) : ''}</Text>
                  {c.unread > 0 && <View style={{ minWidth: 22, height: 22, borderRadius: 11, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ color: '#fff', fontSize: 12, fontWeight: '800' }}>{c.unread}</Text></View>}
                </View>
              </View>
            </Card>
          </Reveal>
        ))}

      <Sheet visible={newChat} onClose={() => { setNewChat(false); setGroup(false); setMembers([]); }} title={group ? 'New group' : 'New message'} subtitle={group ? 'Pick at least 2 players' : 'Find a player to chat with'}>
        <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
          <View style={{ flex: 1 }}><Button title="Direct" variant={group ? 'secondary' : 'primary'} size="sm" icon="person" onPress={() => setGroup(false)} /></View>
          <View style={{ flex: 1 }}><Button title="Group" variant={group ? 'primary' : 'secondary'} size="sm" icon="people" onPress={() => setGroup(true)} /></View>
        </View>
        {group && <Input label="Group name" value={groupName} onChangeText={setGroupName} icon="people-outline" placeholder="Friday night squad" maxLength={60} />}
        <UserPicker onPick={startDirect} multi={group} selected={members.map((m) => m.id)} />
        {group && <View style={{ paddingVertical: 8 }}><Button title={`Create group${members.length ? ` (${members.length})` : ''}`} disabled={members.length < 2 || groupName.trim().length < 2} loading={busy} onPress={createGroup} /></View>}
      </Sheet>
    </Screen>
  );
}
