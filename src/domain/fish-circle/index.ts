export const TOURNAMENT_CHALLENGE_REMINDER = 'tournament_challenge';
export const BIRTHDAY_WISH_REMINDER = 'birthday_wish';

export interface Media {
  type: 'image' | 'video';
  url: string;
}
export interface CircleSong {
  source: 'netease' | 'tencent';
  id: string;
  name: string;
  artist: string;
}
export interface CircleProfile {
  name: string;
  avatar: string;
  cover: string;
}
export interface MomentLikeUser {
  id?: string;
  name: string;
}
export interface Moment {
  id: string;
  userId: string;
  userName: string;
  avatar: string;
  content: string;
  createdAt: string;
  location: string;
  media: Media[];
  music?: CircleSong;
  liked: boolean;
  likes: number;
  likeUsers: MomentLikeUser[];
  comments: number;
  top: boolean;
  visibility: number;
}
export interface Comment {
  avatar: string;
  id: string;
  userId: string;
  userName: string;
  content: string;
  replyName: string;
  replyUserId?: string;
  createdAt: string;
  top: boolean;
  reaction: { liked: boolean; likes: number } | null;
  children: Comment[];
  media: Media[];
}
export interface Page<T> {
  items: T[];
  total: number;
}
export interface Draft {
  content: string;
  location: string;
  media: Media[];
  music?: CircleSong;
}
export type MomentAction = 'delete' | 'top' | 'reward' | 'lottery/start';
export interface CircleReminder {
  id: string;
  senderId: string;
  senderName: string;
  avatar: string;
  content: string;
  image: string;
  action: string;
  createdAt: string;
  read: boolean;
  momentId: string;
  commentId?: string;
  followUserId?: string;
  scriptUserId?: string;
}
export interface FishCirclePort {
  unreadReminderCount(signal: AbortSignal): Promise<number>;
  allReminderAction(action: 'read' | 'delete', signal: AbortSignal): Promise<boolean>;
  reminders(page: number, signal: AbortSignal): Promise<Page<CircleReminder>>;
  reminderAction(action: 'read' | 'delete', ids: string[], signal: AbortSignal): Promise<boolean>;
  detail(id: string, signal: AbortSignal): Promise<Moment>;
  profile(id: string, signal: AbortSignal): Promise<CircleProfile>;
  list(page: number, userId: string, signal: AbortSignal): Promise<Page<Moment>>;
  save(draft: Draft, original: Moment | null, signal: AbortSignal): Promise<boolean>;
  like(id: string, signal: AbortSignal): Promise<boolean>;
  action(action: MomentAction, id: string, value: number, signal: AbortSignal): Promise<string>;
  comments(id: string, page: number, signal: AbortSignal): Promise<Page<Comment>>;
  setCommentLiked(id: string, liked: boolean, signal: AbortSignal): Promise<boolean>;
  comment(
    id: string,
    content: string,
    parent: Comment | null,
    images: Media[],
    signal: AbortSignal,
  ): Promise<boolean>;
  commentAction(
    action: 'delete' | 'top',
    id: string,
    top: boolean,
    signal: AbortSignal,
  ): Promise<boolean>;
  upload(file: File, signal: AbortSignal): Promise<Media>;
  following(id: string, toggle: boolean, signal: AbortSignal): Promise<boolean>;
}
export class CircleError extends Error {
  readonly expired: boolean;
  constructor(message: string, expired = false) {
    super(message);
    this.name = 'CircleError';
    this.expired = expired;
  }
}

export const circleImageAccept =
  'image/jpeg,image/png,image/gif,image/webp,image/heic,image/heif,.heic,.heif';
