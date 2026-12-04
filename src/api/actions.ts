import { api } from './client';
import type { Conversation, Message } from './types';

export const openChatWith = async (userId: string): Promise<string> =>
  (await api.post<{ conversation: Conversation }>('/conversations', { userId })).conversation.id;

/** Opens (or creates) the 1-on-1 thread with `userId` and posts a stake offer in it. */
export const challengeUser = async (userId: string, o: { amount: number; gameType: string; conditions?: string }) => {
  const cid = await openChatWith(userId);
  await api.post<{ message: Message }>(`/conversations/${cid}/offer`, o);
  return cid;
};
