export interface Badge { id: string; name: string; description: string; iconUrl: string }
export interface User {
  id: string; username: string; email?: string; photoUrl?: string | null; bio?: string | null;
  coinBalance: number; wins: number; losses: number; draws: number; winRate: number; totalWon?: number;
  role: 'PLAYER' | 'MODERATOR' | 'ADMIN'; isVerified?: boolean; isPremium?: boolean; badges?: Badge[];
  followerCount?: number; followingCount?: number; postCount?: number; hasPin?: boolean; twoFAEnabled?: boolean;
  settings?: Settings;
}
export interface Settings {
  theme: 'dark' | 'light' | 'gold' | 'system';
  notifications: { matchInvites: boolean; playerReady: boolean; coinAlerts: boolean; social: boolean; serverEvents: boolean; results: boolean };
  privacy: { profileVisibility: 'PUBLIC' | 'FOLLOWERS' | 'PRIVATE'; showCoinBalance: boolean; showGameHistory: boolean; allowChallengesFrom: 'EVERYONE' | 'FOLLOWING' | 'NOBODY' };
  serverPrefs: { autoJoinPublic: boolean; showReadyAlerts: boolean };
}
export interface MiniUser { id: string; username: string; photoUrl?: string | null; wins?: number; losses?: number }
export interface Game {
  id: string; gameType: string; stakeAmount: number; status: string; title?: string | null; conditions?: string | null;
  player1: MiniUser; player2?: MiniUser | null; winner?: MiniUser | null; server?: { id: string; name: string } | null;
  conversation?: string | null; screenshotUrl?: string | null; screenshots?: { url: string; user: string }[]; flags?: string[]; riskScore?: number;
  claimedBy?: any; claimedWinner?: any; conceded?: boolean; isAd?: boolean; result?: string | null; createdAt: string; completedAt?: string | null;
}
export interface Message {
  id: string; sender: MiniUser; content?: string | null; messageType: 'TEXT' | 'COIN_OFFER' | 'SCREENSHOT' | 'SYSTEM';
  screenshotUrl?: string | null; createdAt: string; conversation?: string;
  offer?: { amount: number; gameType?: string; conditions?: string; status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED'; game?: string };
}
export interface Conversation {
  id: string; isGroup: boolean; name: string; photoUrl?: string | null; participants: MiniUser[]; otherUserId?: string | null;
  lastMessage?: { text?: string; type: string; sender?: string; at?: string }; updatedAt: string; unread: number;
  activeGame?: { id: string; status: string; stakeAmount: number; gameType: string; player1: string; player2: string } | null;
}
export interface ServerT {
  id: string; name: string; description?: string | null; gameType: string; isPublic: boolean; maxPlayers: number; memberCount: number;
  isMember: boolean; isOwner: boolean; isFull: boolean; liveGames: number; status: 'active' | 'full' | 'in_game'; inviteCode?: string;
  createdBy?: MiniUser; upcomingEvents?: EventT[];
}
export interface EventT { id: string; title: string; description?: string | null; scheduledAt: string; entryFee: number; attendeeCount: number; registered: boolean; serverId?: string; serverName?: string }
export interface ReadyPlayer { id: string; user: MiniUser; serverId: string; serverName?: string; gameType: string; stake: number; since: string }
export interface Notif { id: string; type: string; title: string; body: string; isRead: boolean; createdAt: string; data?: any }
export interface Post {
  id: string; user: MiniUser; content?: string | null; imageUrl?: string | null; likeCount: number; commentCount: number; shares: number; liked: boolean; createdAt: string;
  game?: { gameType: string; stakeAmount: number } | null;
}
export interface Txn { id: string; type: string; amount: number; status: string; description?: string; createdAt: string; relatedUser?: MiniUser | null }
