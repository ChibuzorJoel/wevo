import React, { useCallback, useMemo, useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Screen } from './Screen';
import { Header, IconButton, SectionTitle, TabHeader } from './Header';
import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { Chip, Pill } from './Chip';
import { Press } from './Press';
import { CountUp, Reveal, Skeleton } from './Motion';
import { CoinText } from './CoinText';
import { EmptyState, ErrorState } from './EmptyState';
import { PostCard } from './PostCard';
import { CommentsSheet } from './CommentsSheet';
import { OfferSheet } from './OfferSheet';
import { Sheet } from './Sheet';
import { Input } from './Input';
import { ActionSheet, Confirm } from './Dialogs';
import { useToast } from './Toast';
import { api, appendImage } from '../api/client';
import { challengeUser, openChatWith } from '../api/actions';
import { useAuth } from '../context/AuthContext';
import { useQuery } from '../hooks/useQuery';
import { useTheme } from '../theme/ThemeContext';
import { glow, radius } from '../theme/tokens';
import { gameLabel, gameIcon, STATUS_LABEL, timeAgo } from '../utils/format';
import type { Game, Post, User } from '../api/types';

type Tab = 'posts' | 'matches' | 'ads';

export function ProfileView({ userId }: { userId?: string }) {
  const { colors } = useTheme();
  const { user: me, refreshUser } = useAuth();
  const toast = useToast();
  const self = !userId || userId === me?.id;
  const id = self ? me!.id : userId!;
  const [tab, setTab] = useState<Tab>('posts');
  const [commentPost, setCommentPost] = useState<Post | null>(null);
  const [composer, setComposer] = useState(false);
  const [offer, setOffer] = useState(false);
  const [menu, setMenu] = useState(false);
  const [reportSheet, setReportSheet] = useState(false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const [busy, setBusy] = useState(false);

  const profile = useQuery(async () => {
    const r = await api.get<any>(`/profile/${id}`);
    if (self) refreshUser();
    return r as { user: User; followerCount: number; followingCount: number; postCount: number; isFollowing: boolean; followsMe: boolean; locked: boolean; isBlocked: boolean };
  }, [id]);
  const posts = useQuery(() => api.get<{ posts: Post[] }>(`/profile/${id}/posts`), [id]);
  const games = useQuery(() => api.get<{ games: Game[] }>('/game/history', { userId: id, status: 'COMPLETED', limit: 30 }).catch(() => ({ games: [] as Game[] })), [id]);
  const ads = useQuery(() => (self ? api.get<{ ads: any[] }>('/ads/mine') : Promise.resolve({ ads: [] })), [id]);

  const p = profile.data;
  const u = p?.user;
  const refreshAll = () => { profile.refresh(); posts.reload(); games.reload(); ads.reload(); };

  const toggleFollow = async () => {
    if (!p) return; setBusy(true);
    try {
      const r = await (p.isFollowing ? api.del<{ isFollowing: boolean }>(`/profile/${id}/follow`) : api.post<{ isFollowing: boolean }>(`/profile/${id}/follow`));
      profile.setData({ ...p, isFollowing: r.isFollowing, followerCount: p.followerCount + (r.isFollowing ? 1 : -1) });
    } catch (e: any) { toast.show({ title: 'Could not update', message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  const message = async () => { try { router.push(`/chat/${await openChatWith(id)}`); } catch (e: any) { toast.show({ title: "Can't message", message: e.message, type: 'error' }); } };
  const block = async () => { try { await api.post(`/settings/blocked/${id}`); toast.show({ title: 'User blocked', type: 'success' }); setConfirmBlock(false); router.back(); } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); } };

  const matchesWon = useMemo(() => (games.data?.games || []).filter((g) => g.winner?.id === id).length, [games.data, id]);

  if (profile.loading) return <Screen header={!self ? <Header title="Profile" /> : undefined} tabBar={self}>{self && <TabHeader title="Profile" />}<Skeleton height={260} radius={24} /><View style={{ height: 14 }} /><Skeleton height={90} radius={20} /></Screen>;
  if (profile.error || !u || !p) return <Screen header={!self ? <Header title="Profile" /> : undefined} tabBar={self}><ErrorState message={profile.error || 'Profile not found'} onRetry={profile.reload} /></Screen>;

  return (
    <Screen tabBar={self} refreshing={profile.refreshing || posts.refreshing} onRefresh={refreshAll}
      header={!self ? <Header title={u.username} right={<IconButton name="ellipsis-horizontal" onPress={() => setMenu(true)} />} /> : undefined}>
      {self && <TabHeader title="Profile" right={<IconButton name="create-outline" onPress={() => router.push('/edit-profile')} />} />}

      <Reveal>
        <View style={[{ borderRadius: radius.xl, overflow: 'hidden', borderWidth: 1, borderColor: colors.borderStrong }, glow(colors.shadow, 0.35, 26)]}>
          <LinearGradient colors={[colors.primaryDark + 'DD', colors.bgElevated]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ padding: 20, alignItems: 'center' }}>
            <Avatar name={u.username} uri={u.photoUrl} size={96} ring />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 12 }}>
              <Text style={{ color: colors.text, fontSize: 24, fontWeight: '900', letterSpacing: -0.5 }}>{u.username}</Text>
              {u.isVerified && <Ionicons name="checkmark-circle" size={20} color={colors.glow} />}
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
              {u.role !== 'PLAYER' && <Pill label={u.role} icon="shield-checkmark" tone="success" />}
              {u.isPremium && <Pill label="PREMIUM" icon="star" tone="warning" />}
              {p.followsMe && !self && <Pill label="Follows you" tone="muted" />}
            </View>
            {!!u.bio && <Text style={{ color: colors.textSecondary, textAlign: 'center', marginTop: 10, fontSize: 14.5, lineHeight: 20, maxWidth: 320 }}>{u.bio}</Text>}

            {u.coinBalance !== undefined && (
              <Press onPress={self ? () => router.push('/wallet') : undefined} haptic={self} style={{ marginTop: 14, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(0,0,0,0.35)', paddingHorizontal: 16, paddingVertical: 9, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.borderStrong }}>
                <CoinText value={u.coinBalance} size={18} />
                {self && <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />}
              </Press>
            )}

            <View style={{ flexDirection: 'row', gap: 10, marginTop: 16, width: '100%' }}>
              {self ? (
                <>
                  <View style={{ flex: 1 }}><Button title="Edit profile" icon="create-outline" variant="secondary" size="sm" onPress={() => router.push('/edit-profile')} /></View>
                  <View style={{ flex: 1 }}><Button title="Wallet" icon="wallet-outline" size="sm" onPress={() => router.push('/wallet')} /></View>
                </>
              ) : p.locked ? null : (
                <>
                  <View style={{ flex: 1 }}><Button title={p.isFollowing ? 'Following' : 'Follow'} icon={p.isFollowing ? 'checkmark' : 'person-add'} variant={p.isFollowing ? 'secondary' : 'primary'} size="sm" loading={busy} onPress={toggleFollow} /></View>
                  <View style={{ flex: 1 }}><Button title="Message" icon="chatbubble" variant="secondary" size="sm" onPress={message} /></View>
                  <View style={{ flex: 1 }}><Button title="Challenge" icon="flash" size="sm" variant="soft" onPress={() => setOffer(true)} /></View>
                </>
              )}
            </View>
          </LinearGradient>
        </View>
      </Reveal>

      <Reveal index={1} style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        {[{ k: 'Wins', v: u.wins, c: colors.success }, { k: 'Losses', v: u.losses, c: colors.danger }, { k: 'Win rate', v: u.winRate, c: colors.primaryLight, s: '%' }].map((s) => (
          <Card key={s.k} style={{ flex: 1 }} padded={false}>
            <View style={{ padding: 14, alignItems: 'center' }}>
              <CountUp value={s.v} format={(n) => `${n}${s.s || ''}`} style={{ color: s.c, fontSize: 26, fontWeight: '900' }} />
              <Text style={{ color: colors.textSecondary, fontSize: 12, fontWeight: '700', marginTop: 2 }}>{s.k}</Text>
            </View>
          </Card>
        ))}
      </Reveal>

      <Reveal index={2} style={{ flexDirection: 'row', marginTop: 10, gap: 10 }}>
        {[{ k: 'Followers', v: p.followerCount }, { k: 'Following', v: p.followingCount }, { k: 'Posts', v: p.postCount }].map((s) => (
          <View key={s.k} style={{ flex: 1, alignItems: 'center', paddingVertical: 8 }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 17 }}>{s.v}</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '600' }}>{s.k}</Text>
          </View>
        ))}
      </Reveal>

      {!!u.badges?.length && (
        <>
          <SectionTitle title="Badges" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {u.badges.map((b, i) => (
              <Reveal key={b.id} index={i}>
                <View style={{ width: 92, alignItems: 'center', padding: 12, borderRadius: radius.lg, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }}>
                  <LinearGradient colors={colors.gradientPrimary} style={[{ width: 46, height: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' }, glow(colors.primary, 0.5, 12)]}>
                    <Ionicons name={(b.iconUrl as any) || 'ribbon'} size={22} color="#fff" />
                  </LinearGradient>
                  <Text numberOfLines={1} style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: 8 }}>{b.name}</Text>
                </View>
              </Reveal>
            ))}
          </ScrollView>
        </>
      )}

      {p.locked ? (
        <EmptyState icon="lock-closed" title="This profile is private" message="Follow this player to see their posts and match history." />
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 24, marginBottom: 14 }}>
            <Chip label="Posts" icon="grid" active={tab === 'posts'} onPress={() => setTab('posts')} />
            <Chip label="Matches" icon="trophy" active={tab === 'matches'} onPress={() => setTab('matches')} />
            {self && <Chip label="Advertise" icon="megaphone" active={tab === 'ads'} onPress={() => setTab('ads')} />}
          </View>

          {tab === 'posts' && (
            <>
              {self && (
                <Card onPress={() => setComposer(true)} style={{ marginBottom: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Avatar name={u.username} uri={u.photoUrl} size={38} />
                    <Text style={{ color: colors.textTertiary, flex: 1, fontSize: 15 }}>Share a win or an update…</Text>
                    <Ionicons name="image-outline" size={22} color={colors.primaryLight} />
                  </View>
                </Card>
              )}
              {posts.loading ? <Skeleton height={120} radius={20} /> : !posts.data?.posts.length ? (
                <EmptyState icon="newspaper" title="No posts yet" message={self ? 'Post your match wins and updates — they show up here.' : 'This player has not posted anything.'} action={self ? 'Create post' : undefined} onAction={() => setComposer(true)} />
              ) : posts.data.posts.map((post, i) => (
                <Reveal key={post.id} index={i}>
                  <PostCard post={post} mine={self} onComments={setCommentPost}
                    onDelete={async (x) => { try { await api.del(`/profile/posts/${x.id}`); posts.reload(); profile.reload(); } catch (e: any) { toast.show({ title: 'Failed', message: e.message, type: 'error' }); } }} />
                </Reveal>
              ))}
            </>
          )}

          {tab === 'matches' && (
            games.loading ? <Skeleton height={80} radius={20} /> : !games.data?.games.length ? (
              <EmptyState icon="trophy" title="No matches yet" message="Completed matches and results show up here." />
            ) : <>
              <Text style={{ color: colors.textSecondary, marginBottom: 10, fontWeight: '600' }}>{matchesWon} win{matchesWon === 1 ? '' : 's'} in the last {games.data.games.length} matches</Text>
              {games.data.games.map((g, i) => <Reveal key={g.id} index={i}><MatchRow game={g} meId={id} /></Reveal>)}
            </>
          )}

          {tab === 'ads' && self && (
            <>
              <Card gradient glowing onPress={() => router.push('/advertise')} style={{ marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
                  <View style={{ width: 52, height: 52, borderRadius: 18, backgroundColor: colors.primary + '30', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="megaphone" size={26} color={colors.glow} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16 }}>Advertise a game</Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>Spend coins to promote an open challenge to every player.</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
                </View>
              </Card>
              {!ads.data?.ads.length ? <Text style={{ color: colors.textTertiary, textAlign: 'center', paddingVertical: 16 }}>You haven't advertised any games yet.</Text> : ads.data.ads.map((a: any) => (
                <Card key={a.id} style={{ marginBottom: 10 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.text, fontWeight: '700', flex: 1 }} numberOfLines={1}>{a.title}</Text>
                    <Pill label={a.active && new Date(a.expiresAt) > new Date() ? a.tier : 'ENDED'} tone={a.active && new Date(a.expiresAt) > new Date() ? 'success' : 'muted'} />
                  </View>
                  <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6 }}>{a.impressions} views · {a.clicks} taps · {a.coinsSpent} coins</Text>
                </Card>
              ))}
            </>
          )}
        </>
      )}

      <CommentsSheet post={commentPost} onClose={() => setCommentPost(null)} onAdded={() => posts.reload()} />
      <ComposeSheet visible={composer} onClose={() => setComposer(false)} onPosted={() => { posts.reload(); profile.reload(); }} />
      <OfferSheet visible={offer} onClose={() => setOffer(false)} opponent={u.username} onSubmit={async (o) => { const cid = await challengeUser(id, o); router.push(`/chat/${cid}`); }} />
      <ActionSheet visible={menu} onClose={() => setMenu(false)} title={u.username} actions={[
        { label: 'Report player', icon: 'flag-outline', onPress: () => setReportSheet(true) },
        { label: 'Block player', icon: 'ban-outline', danger: true, onPress: () => setConfirmBlock(true) },
      ]} />
      <ReportSheet visible={reportSheet} onClose={() => setReportSheet(false)} userId={id} username={u.username} />
      <Confirm visible={confirmBlock} onClose={() => setConfirmBlock(false)} danger title={`Block ${u.username}?`} message="They won't be able to message or challenge you." confirmLabel="Block" onConfirm={block} />
    </Screen>
  );
}

export function MatchRow({ game, meId }: { game: Game; meId: string }) {
  const { colors } = useTheme();
  const won = game.winner?.id === meId;
  const draw = game.result === 'DRAW' || game.result === 'VOID';
  const opp = game.player1.id === meId ? game.player2 : game.player1;
  const tone = draw ? colors.textSecondary : won ? colors.success : colors.danger;
  return (
    <Card style={{ marginBottom: 10 }} padded={false}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, backgroundColor: tone + '1F', alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name={gameIcon(game.gameType)} size={22} color={tone} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{gameLabel(game.gameType)} <Text style={{ color: colors.textSecondary, fontWeight: '500' }}>vs {opp?.username || 'Open'}</Text></Text>
          <Text style={{ color: colors.textTertiary, fontSize: 12, marginTop: 2 }}>{timeAgo(game.completedAt || game.createdAt)} ago · {STATUS_LABEL[game.status] || game.status}</Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 4 }}>
          <Pill label={draw ? (game.result || 'DRAW') : won ? 'WIN' : 'LOSS'} tone={draw ? 'muted' : won ? 'success' : 'danger'} />
          {game.stakeAmount > 0 && <CoinText value={game.stakeAmount} size={12} color={tone} prefix={draw ? '' : won ? '+' : '-'} />}
        </View>
      </View>
    </Card>
  );
}

function ComposeSheet({ visible, onClose, onPosted }: { visible: boolean; onClose: () => void; onPosted: () => void }) {
  const toast = useToast();
  const { colors } = useTheme();
  const [text, setText] = useState('');
  const [img, setImg] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [busy, setBusy] = useState(false);
  const pick = async () => { const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 }); if (!r.canceled) setImg(r.assets[0]); };
  const post = async () => {
    setBusy(true);
    try {
      const f = new FormData(); f.append('content', text.trim()); if (img) await appendImage(f, 'image', img);
      await api.upload('POST', '/profile/posts', f);
      setText(''); setImg(null); onClose(); onPosted();
    } catch (e: any) { toast.show({ title: "Couldn't post", message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="New post">
      <Input value={text} onChangeText={setText} multiline placeholder="What's happening?" maxLength={500} />
      {img && <Image source={{ uri: img.uri }} style={{ width: '100%', height: 180, borderRadius: 14, marginBottom: 14 }} />}
      <View style={{ flexDirection: 'row', gap: 10, paddingBottom: 8 }}>
        <View style={{ flex: 1 }}><Button title={img ? 'Change photo' : 'Add photo'} icon="image-outline" variant="secondary" onPress={pick} /></View>
        <View style={{ flex: 1 }}><Button title="Post" icon="send" disabled={!text.trim() && !img} loading={busy} onPress={post} /></View>
      </View>
    </Sheet>
  );
}

export function ReportSheet({ visible, onClose, userId, username, gameId }: { visible: boolean; onClose: () => void; userId: string; username: string; gameId?: string }) {
  const toast = useToast();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const REASONS = ['Cheating', 'Harassment', 'Fake screenshot', 'Scam / non-payment'];
  const submit = async () => {
    setBusy(true);
    try { await api.post('/moderation/report', { reportedId: userId, gameId, reason }); toast.show({ title: 'Report sent', message: 'Our moderators will review it.', type: 'success' }); setReason(''); onClose(); }
    catch (e: any) { toast.show({ title: "Couldn't report", message: e.message, type: 'error' }); } finally { setBusy(false); }
  };
  return (
    <Sheet visible={visible} onClose={onClose} title={`Report ${username}`} subtitle="Tell us what happened.">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 14 }}>{REASONS.map((r) => <Chip key={r} label={r} active={reason === r} onPress={() => setReason(r)} />)}</View>
      <Input value={reason} onChangeText={setReason} multiline placeholder="Add details…" maxLength={500} />
      <View style={{ paddingBottom: 8 }}><Button title="Submit report" icon="flag" disabled={reason.trim().length < 3} loading={busy} onPress={submit} /></View>
    </Sheet>
  );
}
