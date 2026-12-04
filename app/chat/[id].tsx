import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, KeyboardAvoidingView, Platform, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header, IconButton } from '../../src/components/Header';
import { Avatar } from '../../src/components/Avatar';
import { Press } from '../../src/components/Press';
import { Button } from '../../src/components/Button';
import { Pill } from '../../src/components/Chip';
import { Pop } from '../../src/components/Motion';
import { CoinText } from '../../src/components/CoinText';
import { OfferSheet } from '../../src/components/OfferSheet';
import { ActionSheet, ImageViewer } from '../../src/components/Dialogs';
import { ReportSheet } from '../../src/components/ProfileView';
import { useToast } from '../../src/components/Toast';
import { api, appendImage } from '../../src/api/client';
import { assetUrl } from '../../src/config';
import { useAuth } from '../../src/context/AuthContext';
import { useLive, useLiveEvent } from '../../src/context/LiveContext';
import { useTheme } from '../../src/theme/ThemeContext';
import { clock, dayLabel, gameLabel } from '../../src/utils/format';
import { radius } from '../../src/theme/tokens';
import type { Conversation, Message } from '../../src/api/types';

export default function ChatRoom() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const { user, isStaff } = useAuth();
  const { socket, connected, refreshCounts } = useLive();
  const toast = useToast();
  const insets = useSafeAreaInsets();
  const [convo, setConvo] = useState<Conversation | null>(null);
  const [msgs, setMsgs] = useState<Message[]>([]);          // oldest → newest
  const [loading, setLoading] = useState(true);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [offer, setOffer] = useState(false);
  const [winnerMenu, setWinnerMenu] = useState(false);
  const [attachMenu, setAttachMenu] = useState(false);
  const [viewer, setViewer] = useState<string | null>(null);
  const [typing, setTyping] = useState(false);
  const [report, setReport] = useState(false);
  const [gameBusy, setGameBusy] = useState(false);
  const typingTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const lastTypingEmit = useRef(0);

  const loadConvo = useCallback(async () => { try { setConvo((await api.get<{ conversation: Conversation }>(`/conversations/${id}`)).conversation); } catch { /* ignore */ } }, [id]);
  const markRead = useCallback(() => { api.post(`/conversations/${id}/read`).then(refreshCounts).catch(() => {}); }, [id, refreshCounts]);

  useEffect(() => {
    (async () => {
      try {
        const [c, m] = await Promise.all([api.get<{ conversation: Conversation }>(`/conversations/${id}`), api.get<{ messages: Message[] }>(`/conversations/${id}/messages`)]);
        setConvo(c.conversation); setMsgs(m.messages); markRead();
      } catch (e: any) { toast.show({ title: "Can't open chat", message: e.message, type: 'error' }); router.back(); }
      finally { setLoading(false); }
    })();
  }, [id]);

  useEffect(() => { if (connected && socket) socket.emit('join:conversation', { conversationId: id }); }, [connected, socket, id]);

  const upsert = useCallback((m: Message) => setMsgs((cur) => {
    const i = cur.findIndex((x) => x.id === m.id);
    if (i >= 0) { const n = cur.slice(); n[i] = m; return n; }
    return [...cur, m];
  }), []);

  useLiveEvent('message:new', (m: Message) => { if (String(m.conversation) === id) { upsert(m); if (m.sender.id !== user?.id) markRead(); if (m.messageType !== 'TEXT') loadConvo(); } });
  useLiveEvent('message:update', (m: Message) => { if (String(m.conversation) === id) upsert(m); });
  useLiveEvent('game:update', () => loadConvo());
  useLiveEvent('typing:start', (p: any) => { if (p.conversationId === id && p.userId !== user?.id) { setTyping(true); clearTimeout(typingTimer.current); typingTimer.current = setTimeout(() => setTyping(false), 3500); } });
  useLiveEvent('typing:stop', (p: any) => { if (p.conversationId === id) setTyping(false); });

  const onType = (t: string) => {
    setText(t);
    if (socket && Date.now() - lastTypingEmit.current > 2000) { lastTypingEmit.current = Date.now(); socket.emit('typing:start', { conversationId: id }); }
  };

  const send = async () => {
    const content = text.trim(); if (!content || sending) return;
    setText(''); setSending(true);
    try { const r = await api.post<{ message: Message }>(`/conversations/${id}/messages`, { content }); upsert(r.message); }
    catch (e: any) { setText(content); toast.show({ title: 'Not sent', message: e.message, type: 'error' }); } finally { setSending(false); }
  };

  const sendImage = async (source: 'library' | 'camera') => {
    try {
      const perm = source === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : { granted: true };
      if (!perm.granted) { toast.show({ title: 'Camera permission needed', type: 'error' }); return; }
      const r = source === 'camera' ? await ImagePicker.launchCameraAsync({ quality: 0.7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (r.canceled) return;
      setSending(true);
      const f = new FormData(); await appendImage(f, 'screenshot', r.assets[0]);
      const res = await api.upload<{ message: Message }>('POST', `/conversations/${id}/messages`, f);
      upsert(res.message); loadConvo();
      if (convo?.activeGame?.status === 'IN_PROGRESS') toast.show({ title: 'Proof submitted', message: 'A moderator will verify the result.', type: 'success' });
    } catch (e: any) { toast.show({ title: 'Upload failed', message: e.message, type: 'error' }); } finally { setSending(false); }
  };

  const respondOffer = async (m: Message, accept: boolean) => {
    try { const r = await api.post<{ message: Message }>(`/conversations/${id}/offers/${m.id}/respond`, { accept }); upsert(r.message); loadConvo(); api.get('/profile/me').catch(() => {}); if (accept) toast.show({ title: 'Match started 🏁', message: 'Stakes are locked in escrow.', type: 'success' }); }
    catch (e: any) { toast.show({ title: accept ? "Couldn't accept" : "Couldn't decline", message: e.message, type: 'error' }); }
  };

  const game = convo?.activeGame;
  const gameAction = async (path: string, ok: string, body?: any) => {
    if (!game) return; setGameBusy(true);
    try { await api.post(`/game/${game.id}/${path}`, body); toast.show({ title: ok, type: 'success' }); loadConvo(); }
    catch (e: any) { toast.show({ title: 'Action failed', message: e.message, type: 'error' }); } finally { setGameBusy(false); }
  };

  const other = useMemo(() => convo?.participants.find((p) => p.id !== user?.id), [convo, user?.id]);
  const data = useMemo(() => [...msgs].reverse(), [msgs]);           // inverted list wants newest first

  const iAmPlayer = game && (game.player1 === user?.id || game.player2 === user?.id);
  const statusInfo = game?.status === 'IN_PROGRESS' ? { tone: colors.success, text: 'Match in progress', hint: 'Play your game, then declare the winner and upload a screenshot as proof.' }
    : game?.status === 'AWAITING_VERIFICATION' ? { tone: colors.warning, text: 'Awaiting moderator', hint: 'A moderator is verifying the result. Stakes stay locked until then.' }
    : game?.status === 'DISPUTED' ? { tone: colors.danger, text: 'Result disputed', hint: 'Both players claim the win. A moderator will review the screenshots and chat.' } : null;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: insets.top }}>
      <Header
        title={convo?.name || '…'} subtitle={typing ? 'typing…' : convo?.isGroup ? `${convo.participants.length} players` : connected ? 'online' : 'connecting…'}
        right={<>
          {convo && !convo.isGroup && <Press onPress={() => other && router.push(`/user/${other.id}`)}><Avatar name={convo.name} uri={convo.photoUrl} size={42} /></Press>}
          {convo && !convo.isGroup && other && <IconButton name="flag-outline" onPress={() => setReport(true)} />}
        </>}
      />

      {game && statusInfo && (
        <View style={{ marginHorizontal: 16, marginBottom: 6, borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: statusInfo.tone + '66' }}>
          <LinearGradient colors={[statusInfo.tone + '26', colors.surface]} style={{ padding: 12 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name={game.status === 'IN_PROGRESS' ? 'flash' : game.status === 'DISPUTED' ? 'warning' : 'hourglass'} size={20} color={statusInfo.tone} />
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14.5 }}>{statusInfo.text} · {gameLabel(game.gameType)}</Text>
                <Text style={{ color: colors.textSecondary, fontSize: 12, marginTop: 2 }}>{statusInfo.hint}</Text>
              </View>
              {game.stakeAmount > 0 && <CoinText value={game.stakeAmount * 2} size={14} />}
            </View>
            {iAmPlayer && game.status === 'IN_PROGRESS' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}><Button title="Declare winner" icon="trophy" size="sm" loading={gameBusy} onPress={() => setWinnerMenu(true)} /></View>
                <View style={{ flex: 1 }}><Button title="Send proof" icon="camera" size="sm" variant="secondary" onPress={() => setAttachMenu(true)} /></View>
              </View>
            )}
            {iAmPlayer && game.status === 'AWAITING_VERIFICATION' && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
                <View style={{ flex: 1 }}><Button title="Add screenshot" icon="camera" size="sm" variant="secondary" onPress={() => setAttachMenu(true)} /></View>
                <View style={{ flex: 1 }}><Button title="Dispute" icon="warning" size="sm" variant="danger" loading={gameBusy} onPress={() => gameAction('dispute', 'Dispute raised')} /></View>
              </View>
            )}
          </LinearGradient>
        </View>
      )}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {loading ? <ActivityIndicator color={colors.primaryLight} style={{ marginTop: 40 }} /> : (
          <FlatList
            inverted data={data} keyExtractor={(m) => m.id} contentContainerStyle={{ padding: 16, paddingTop: 8 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
            ListEmptyComponent={<View style={{ transform: [{ scaleY: -1 }], alignItems: 'center', padding: 40 }}><Ionicons name="chatbubbles-outline" size={40} color={colors.textTertiary} /><Text style={{ color: colors.textSecondary, marginTop: 10, textAlign: 'center' }}>No messages yet.{'\n'}Say hi, then send a coin offer to start a match.</Text></View>}
            renderItem={({ item, index }) => {
              const older = data[index + 1];
              const showDay = !older || dayLabel(older.createdAt) !== dayLabel(item.createdAt);
              return (
                <View>
                  <Bubble m={item} mine={item.sender.id === user?.id} group={!!convo?.isGroup} onRespond={respondOffer} onImage={setViewer} canRespond={!game} />
                  {showDay && <View style={{ alignItems: 'center', marginVertical: 12 }}><Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '700' }}>{dayLabel(item.createdAt)}</Text></View>}
                </View>
              );
            }}
          />
        )}

        <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 12, paddingTop: 8, paddingBottom: insets.bottom + 8, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.bgElevated }}>
          <IconButton name="image-outline" onPress={() => setAttachMenu(true)} />
          {convo && !convo.isGroup && !game && <IconButton name="cash-outline" tone={colors.warning} onPress={() => setOffer(true)} />}
          <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 22, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 14, minHeight: 44, justifyContent: 'center' }}>
            <TextInput value={text} onChangeText={onType} placeholder="Message…" placeholderTextColor={colors.textTertiary} multiline maxLength={2000}
              onSubmitEditing={Platform.OS === 'web' ? send : undefined} blurOnSubmit={false}
              style={{ color: colors.text, fontSize: 16, maxHeight: 110, paddingVertical: 10, outlineStyle: 'none' } as any} />
          </View>
          <Press onPress={send} disabled={!text.trim()} style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }}>
            <LinearGradient colors={colors.gradientPrimary} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              {sending ? <ActivityIndicator color="#fff" size="small" /> : <Ionicons name="send" size={19} color="#fff" style={{ marginLeft: 2 }} />}
            </LinearGradient>
          </Press>
        </View>
      </KeyboardAvoidingView>

      <OfferSheet visible={offer} onClose={() => setOffer(false)} opponent={other?.username}
        onSubmit={async (o) => { const r = await api.post<{ message: Message }>(`/conversations/${id}/offer`, o); upsert(r.message); }} />

      <ActionSheet visible={winnerMenu} onClose={() => setWinnerMenu(false)} title="Who won?" subtitle="A moderator verifies every result before coins move." actions={[
        { label: 'I won', icon: 'trophy', hint: 'Claim the win — upload your screenshot as proof.', onPress: () => gameAction('declare', 'Win declared — awaiting moderator', { winnerId: user?.id }) },
        { label: 'I lost', icon: 'flag', hint: 'Concede so the moderator can confirm quickly.', danger: true, onPress: () => gameAction('concede', 'You conceded the match') },
      ]} />
      <ActionSheet visible={attachMenu} onClose={() => setAttachMenu(false)} title="Send a screenshot" subtitle={game?.status === 'IN_PROGRESS' ? 'Screenshots sent during a match count as proof of the result.' : undefined} actions={[
        { label: 'Choose from gallery', icon: 'images', onPress: () => sendImage('library') },
        ...(Platform.OS !== 'web' ? [{ label: 'Take a photo', icon: 'camera' as const, onPress: () => sendImage('camera') }] : []),
      ]} />
      <ImageViewer uri={viewer} onClose={() => setViewer(null)} />
      {other && <ReportSheet visible={report} onClose={() => setReport(false)} userId={other.id} username={other.username} gameId={game?.id} />}
    </View>
  );
}

function Bubble({ m, mine, group, onRespond, onImage, canRespond }: { m: Message; mine: boolean; group: boolean; onRespond: (m: Message, a: boolean) => void; onImage: (u: string) => void; canRespond: boolean }) {
  const { colors } = useTheme();

  if (m.messageType === 'SYSTEM') {
    return <View style={{ alignItems: 'center', marginVertical: 8 }}><View style={{ backgroundColor: colors.surface2, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 7, maxWidth: '88%', borderWidth: 1, borderColor: colors.border }}><Text style={{ color: colors.textSecondary, fontSize: 12.5, textAlign: 'center', lineHeight: 18 }}>{m.content}</Text></View></View>;
  }

  if (m.messageType === 'COIN_OFFER' && m.offer) {
    const o = m.offer; const pending = o.status === 'PENDING';
    const tone = o.status === 'ACCEPTED' ? colors.success : o.status === 'DECLINED' || o.status === 'EXPIRED' ? colors.textTertiary : colors.warning;
    return (
      <Pop style={{ alignSelf: mine ? 'flex-end' : 'flex-start', width: '84%', marginVertical: 6 }}>
        <View style={{ borderRadius: radius.lg, overflow: 'hidden', borderWidth: 1, borderColor: tone + '77' }}>
          <LinearGradient colors={[tone + '30', colors.surface]} style={{ padding: 14 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
              <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '800', letterSpacing: 1 }}>{mine ? 'YOUR OFFER' : `${m.sender.username.toUpperCase()}'S OFFER`}</Text>
              <Pill label={o.status} tone={o.status === 'ACCEPTED' ? 'success' : pending ? 'warning' : 'muted'} />
            </View>
            <View style={{ marginVertical: 10 }}><CoinText value={o.amount} size={28} /></View>
            <Text style={{ color: colors.text, fontWeight: '600' }}>{gameLabel(o.gameType)}</Text>
            {!!o.conditions && <Text style={{ color: colors.textSecondary, marginTop: 4, fontSize: 13.5 }}>“{o.conditions}”</Text>}
            <Text style={{ color: colors.textTertiary, fontSize: 11.5, marginTop: 8 }}>Winner takes {(o.amount * 2).toLocaleString()} coins · {clock(m.createdAt)}</Text>
            {pending && !mine && (
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 12 }}>
                <View style={{ flex: 1 }}><Button title="Decline" size="sm" variant="secondary" onPress={() => onRespond(m, false)} /></View>
                <View style={{ flex: 1 }}><Button title="Accept" size="sm" variant="success" icon="checkmark" disabled={!canRespond} onPress={() => onRespond(m, true)} /></View>
              </View>
            )}
            {pending && mine && <Text style={{ color: colors.textSecondary, fontSize: 12.5, marginTop: 10 }}>Waiting for {`them`} to respond…</Text>}
          </LinearGradient>
        </View>
      </Pop>
    );
  }

  const shot = m.messageType === 'SCREENSHOT' && m.screenshotUrl;
  return (
    <Pop style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '82%', marginVertical: 3 }}>
      {!mine && group && <Text style={{ color: colors.primaryLight, fontSize: 12, fontWeight: '700', marginBottom: 2, marginLeft: 6 }}>{m.sender.username}</Text>}
      <View style={[{ borderRadius: 20, paddingHorizontal: shot ? 4 : 14, paddingVertical: shot ? 4 : 9, overflow: 'hidden' }, mine ? { backgroundColor: colors.primary, borderBottomRightRadius: 6 } : { backgroundColor: colors.surface2, borderBottomLeftRadius: 6, borderWidth: 1, borderColor: colors.border }]}>
        {shot && (
          <Press haptic={false} scaleTo={0.98} onPress={() => onImage(m.screenshotUrl!)}>
            <Image source={{ uri: assetUrl(m.screenshotUrl) }} style={{ width: 230, height: 170, borderRadius: 16 }} resizeMode="cover" />
          </Press>
        )}
        {!!m.content && !(shot && m.content === 'Result screenshot') && <Text style={{ color: mine ? colors.onPrimary : colors.text, fontSize: 15.5, lineHeight: 21, paddingHorizontal: shot ? 10 : 0, paddingTop: shot ? 6 : 0 }}>{m.content}</Text>}
        <Text style={{ color: mine ? 'rgba(255,255,255,0.7)' : colors.textTertiary, fontSize: 10.5, alignSelf: 'flex-end', marginTop: 3, marginRight: shot ? 8 : 0, marginBottom: shot ? 4 : 0 }}>{clock(m.createdAt)}</Text>
      </View>
    </Pop>
  );
}
