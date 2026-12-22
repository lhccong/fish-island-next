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
  rightTop: boolean;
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
export type PinTarget = 'top' | 'rightTop';
export type MomentAction = 'delete' | 'reward' | 'lottery';
export interface LotteryConditions {
  following: boolean;
  minSponsorAmount: string | null;
  minLevel: number | null;
}
export interface LotteryPool {
  poolId: string;
  count: number;
}
export interface LotteryParticipant {
  number: number;
  name: string;
  avatar: string;
}

export interface LotteryResult {
  participants: LotteryParticipant[];
  winners: LotteryParticipant[];
  publishedComments: number;
}
export const maxLotteryLevel = 14;
export const defaultSponsorAmount = '9.9';
export function lotteryAmountError(amount: string | null) {
  if (amount === null) return '';
  if (!/^\d{1,13}(?:\.\d{1,2})?$/.test(amount) || !/[1-9]/.test(amount))
    return '赞助金额须大于 0，整数最多 13 位，小数最多 2 位';
  return '';
}
export function parseLotteryNumbers(value: string, count: number) {
  const parts = value.trim().split(/[\s,，、]+/u);
  if (!value.trim()) return { numbers: [], error: '' };
  if (parts.length > 100) return { numbers: [], error: '一次最多输入 100 个号码' };
  const numbers = parts.map(Number);
  if (parts.some((part) => !/^\d+$/.test(part)) || numbers.some((n) => n < 1 || n > count))
    return { numbers: [], error: `请输入 1 到 ${count} 之间的整数` };
  if (new Set(numbers).size !== numbers.length) return { numbers: [], error: '中奖号码不能重复' };
  return { numbers, error: '' };
}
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
  rightPins(page: number, userId: string, signal: AbortSignal): Promise<Page<Moment>>;
  setPin(id: string, target: PinTarget, enabled: boolean, signal: AbortSignal): Promise<boolean>;
  save(draft: Draft, original: Moment | null, signal: AbortSignal): Promise<boolean>;
  like(id: string, signal: AbortSignal): Promise<boolean>;
  isPermanentVip(signal: AbortSignal): Promise<boolean>;
  prepareLottery(
    id: string,
    conditions: LotteryConditions,
    signal: AbortSignal,
  ): Promise<LotteryPool | null>;
  drawLottery(
    id: string,
    pool: LotteryPool,
    numbers: number[],
    signal: AbortSignal,
  ): Promise<LotteryResult>;
  action(
    action: Exclude<MomentAction, 'lottery'>,
    id: string,
    value: number,
    signal: AbortSignal,
  ): Promise<string>;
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
