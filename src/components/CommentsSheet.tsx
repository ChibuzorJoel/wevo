import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { Sheet } from './Sheet';
import { Avatar } from './Avatar';
import { Input } from './Input';
import { Button } from './Button';
import { api } from '../api/client';
import { useTheme } from '../theme/ThemeContext';
import { timeAgo } from '../utils/format';
import type { Post } from '../api/types';

export function CommentsSheet({ post, onClose, onAdded }: { post: Post | null; onClose: () => void; onAdded?: (postId: string, count: number) => void }) {
  const { colors } = useTheme();
  const [comments, setComments] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!post) return;
    setLoading(true); setComments([]); setText('');
    api.get<{ comments: any[] }>(`/profile/posts/${post.id}/comments`).then((r) => setComments(r.comments)).catch(() => {}).finally(() => setLoading(false));
  }, [post?.id]);

  const send = async () => {
    if (!post || !text.trim()) return;
    setBusy(true);
    try { const r = await api.post<{ comment: any; commentCount: number }>(`/profile/posts/${post.id}/comment`, { content: text.trim() }); setComments((c) => [r.comment, ...c]); setText(''); onAdded?.(post.id, r.commentCount); }
    catch { /* toast handled upstream */ } finally { setBusy(false); }
  };

  return (
    <Sheet visible={!!post} onClose={onClose} title="Comments" subtitle={post ? `${post.commentCount} on this post` : undefined}>
      <Input value={text} onChangeText={setText} placeholder="Add a comment…" icon="chatbubble-ellipses-outline" maxLength={500} returnKeyType="send" onSubmitEditing={send} />
      <View style={{ marginTop: -4, marginBottom: 14 }}><Button title="Post comment" size="sm" disabled={!text.trim()} loading={busy} onPress={send} /></View>
      {loading && <ActivityIndicator color={colors.primaryLight} style={{ marginVertical: 20 }} />}
      {!loading && !comments.length && <Text style={{ color: colors.textTertiary, textAlign: 'center', paddingVertical: 20 }}>No comments yet — be the first.</Text>}
      {comments.map((c) => (
        <View key={c.id} style={{ flexDirection: 'row', gap: 10, marginBottom: 14 }}>
          <Avatar name={c.user?.username} uri={c.user?.photoUrl} size={34} />
          <View style={{ flex: 1, backgroundColor: colors.surface, borderRadius: 14, padding: 10, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{c.user?.username} <Text style={{ color: colors.textTertiary, fontWeight: '500' }}>· {timeAgo(c.createdAt)}</Text></Text>
            <Text style={{ color: colors.text, marginTop: 3, fontSize: 14.5, lineHeight: 20 }}>{c.content}</Text>
          </View>
        </View>
      ))}
    </Sheet>
  );
}
