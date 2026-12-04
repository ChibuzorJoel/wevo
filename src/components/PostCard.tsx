import React, { useRef, useState } from 'react';
import { Animated, Image, Platform, Share, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Avatar } from './Avatar';
import { Card } from './Card';
import { Press } from './Press';
import { Pill } from './Chip';
import { ImageViewer } from './Dialogs';
import { api } from '../api/client';
import { assetUrl } from '../config';
import { useTheme } from '../theme/ThemeContext';
import { compact, gameLabel, timeAgo } from '../utils/format';
import type { Post } from '../api/types';

export function PostCard({ post, mine, onComments, onDelete }: { post: Post; mine?: boolean; onComments: (p: Post) => void; onDelete?: (p: Post) => void }) {
  const { colors } = useTheme();
  const [liked, setLiked] = useState(post.liked);
  const [likes, setLikes] = useState(post.likeCount);
  const [shares, setShares] = useState(post.shares);
  const [viewer, setViewer] = useState(false);
  const heart = useRef(new Animated.Value(1)).current;

  const like = async () => {
    const was = liked;
    setLiked(!was); setLikes((n) => n + (was ? -1 : 1));
    Animated.sequence([Animated.spring(heart, { toValue: 1.4, useNativeDriver: Platform.OS !== 'web', speed: 40 }), Animated.spring(heart, { toValue: 1, useNativeDriver: Platform.OS !== 'web', speed: 30 })]).start();
    try { const r = await api.post<{ liked: boolean; likeCount: number }>(`/profile/posts/${post.id}/like`); setLiked(r.liked); setLikes(r.likeCount); }
    catch { setLiked(was); setLikes((n) => n + (was ? 1 : -1)); }
  };
  const share = async () => {
    try { await Share.share({ message: `${post.user.username} on Wevo: ${post.content || 'Check out this post'}` }); const r = await api.post<{ shares: number }>(`/profile/posts/${post.id}/share`); setShares(r.shares); } catch { /* cancelled */ }
  };

  return (
    <Card style={{ marginBottom: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <Press haptic={false} onPress={() => !mine && router.push(`/user/${post.user.id}`)}><Avatar name={post.user.username} uri={post.user.photoUrl} size={40} /></Press>
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>{post.user.username}</Text>
          <Text style={{ color: colors.textTertiary, fontSize: 12 }}>{timeAgo(post.createdAt)} ago</Text>
        </View>
        {post.game && <Pill label={gameLabel(post.game.gameType)} icon="trophy" tone="warning" />}
        {mine && onDelete && <Press haptic={false} onPress={() => onDelete(post)} style={{ padding: 6 }}><Ionicons name="trash-outline" size={18} color={colors.textTertiary} /></Press>}
      </View>
      {!!post.content && <Text style={{ color: colors.text, fontSize: 15.5, lineHeight: 22 }}>{post.content}</Text>}
      {!!post.imageUrl && (
        <Press haptic={false} scaleTo={0.99} onPress={() => setViewer(true)} style={{ marginTop: 10 }}>
          <Image source={{ uri: assetUrl(post.imageUrl) }} style={{ width: '100%', aspectRatio: 1.5, borderRadius: 14, backgroundColor: colors.surface2 }} resizeMode="cover" />
        </Press>
      )}
      <View style={[styles.actions, { borderTopColor: colors.border }]}>
        <Press onPress={like} haptic style={styles.act}>
          <Animated.View style={{ transform: [{ scale: heart }] }}><Ionicons name={liked ? 'heart' : 'heart-outline'} size={21} color={liked ? colors.danger : colors.textSecondary} /></Animated.View>
          <Text style={[styles.count, { color: liked ? colors.danger : colors.textSecondary }]}>{compact(likes)}</Text>
        </Press>
        <Press onPress={() => onComments(post)} style={styles.act}><Ionicons name="chatbubble-outline" size={19} color={colors.textSecondary} /><Text style={[styles.count, { color: colors.textSecondary }]}>{compact(post.commentCount)}</Text></Press>
        <Press onPress={share} style={styles.act}><Ionicons name="arrow-redo-outline" size={20} color={colors.textSecondary} /><Text style={[styles.count, { color: colors.textSecondary }]}>{compact(shares)}</Text></Press>
      </View>
      {viewer && <ImageViewer uri={post.imageUrl} onClose={() => setViewer(false)} />}
    </Card>
  );
}
const styles = StyleSheet.create({
  actions: { flexDirection: 'row', gap: 22, marginTop: 12, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  act: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  count: { fontWeight: '700', fontSize: 13 },
});
