// 客户端领域模型；后端 DTO 必须在 infrastructure 映射后进入此边界。
import type { ChatBubbleArtwork } from './bubble-style';
import type { BigFishEmoticonKeyword } from './big-fish-emoticon';

export {
  GiftVerificationRequired,
  type GiftPuzzle,
  type GiftVerificationPort,
} from './gift-verification';
export { encodeMusicMessage, parseMusicMessage } from './music-message';
export { formatContentShare, parseContentShare } from './content-share';
export { parseBubbleStyle } from './bubble-style';
export type { ChatBubbleArtwork } from './bubble-style';
export type { ChatMusicSong } from './music-message';
export type { ChatReportPort, ChatReportReason } from './report';
export type MessageId = string;
export type {
  ChatListAppearance,
  ChatListPreferencesPort,
  ConversationListEdit,
} from './list-preferences';
export { defaultChatListAppearance, parseChatListAppearance } from './list-preferences';
export type { UserRemarks, ChatRemarksPort } from './remarks';
export { parseEmojiText } from './emoji';
export { parseInvitationText } from './game-invitation';
export type { InvitationGame } from './game-invitation';
export type { ChatImageUploadPort } from './image-upload';
export type { ChatImageOcrPort } from './image-ocr';
export {
  decodeTitleId,
  decodeTitleIds,
  senderTitle,
  memberLevelEmoji,
  titleArtworkUrl,
} from './sender-title';
export type { ChatTitle, ChatTitleCatalogPort } from './sender-title';
export { sortMembersByLevel } from './member-order';
export type { ChatEmoticon, ChatEmoticonPort } from './emoticons';
export { parseBigFishEmoticonKeyword } from './big-fish-emoticon';
export type { BigFishEmoticonKeyword } from './big-fish-emoticon';
export type ConversationId = string;
export {
  parseMessageContent,
  hasRewardMessageContent,
  chatImageUrl,
  messageClipboardText,
  messagePreview,
} from './message-content';
export type { MessageContentPart } from './message-content';
export type { RedPacketDetail, RedPacketRecord, RedPacketPort } from './red-packet';
export type { RedPacketCreateInput, RedPacketFormValues } from './red-packet';
export { RedPacketCreateError, validateRedPacketForm } from './red-packet';

export interface ReceivedMessage {
  bigFish?: true;
  bigFishEmoticonUrl?: string;
  bigFishEmoticonKeyword?: BigFishEmoticonKeyword;
  bubbleId?: string;
  bubbleArtwork?: ChatBubbleArtwork;
  poke?: { targetId: string; targetName: string; suffix: string };
  id: string;
  senderId: string;
  senderName: string;
  senderTitleId?: string;
  senderTitleIds?: readonly string[];
  senderLevel?: number;
  senderRegion?: string;
  senderAvatar?: string | null;
  senderAvatarFrame?: string;
  content: string;
  createdAt: number;
  revoked: boolean;
  clientMessageId?: string;
  delivery?: 'sending' | 'failed' | 'sent' | undefined;
  sendError?: string | undefined;
  quote?: { id: string; senderName: string; content: string };
}
export type ChatEvent =
  { type: 'message'; message: ReceivedMessage } | { type: 'revoke'; id: string };
export type OnlineMembersEvent =
  | { type: 'members-snapshot' | 'members-online'; members: readonly OnlineMember[] }
  | { type: 'member-offline'; id: string };
export type BigFishEvent = {
  type: 'big-fish';
  id: string;
  text: string;
  summary?: true;
} & ({ status: 'thinking' | 'error' } | { status: 'speech'; message: ReceivedMessage });
export type ChatRealtimeEvent = ChatEvent | OnlineMembersEvent | BigFishEvent;
export type ChatConnectionState =
  'connecting' | 'connected' | 'reconnecting' | 'offline' | 'unauthorized' | 'closed';
export interface ChatConnection {
  close(): void;
  retry(): void;
  revoke(id: string): boolean;
}
export interface ChatRealtimePort {
  connect(
    onEvent: (event: ChatRealtimeEvent) => void,
    onState: (state: ChatConnectionState) => void,
  ): ChatConnection;
}

export interface ChatPreferencesPort {
  readHideAvatarFrames(): boolean;
  writeHideAvatarFrames(value: boolean): void;
  readDeferImages(): boolean;
  writeDeferImages(value: boolean): void;
  readHideBubbleDecorations(): boolean;
  writeHideBubbleDecorations(value: boolean): void;
  readShowBigFish(): boolean;
  writeShowBigFish(value: boolean): void;
  readShowAvatars(): boolean;
  writeShowAvatars(value: boolean): void;
  readGroupName(): string | null;
  writeGroupName(name: string): void;
}

export interface OnlineMember {
  id: string;
  name: string;
  avatar: string | null;
  avatarFrameUrl?: string | undefined;
  level?: number | undefined;
  titleId?: string;
  titleIds?: readonly string[];
}

export interface OnlineMembersPort {
  loadOnlineMembers(signal: AbortSignal): Promise<readonly OnlineMember[]>;
}

export interface TextMessage {
  id: MessageId;
  conversationId: ConversationId;
  senderId: string;
  kind: 'text';
  content: string;
  createdAt: number;
  status: 'sending' | 'sent' | 'failed' | 'revoked';
  clientMessageId?: string;
}

export interface MessagePage {
  messages: readonly ReceivedMessage[];
  nextCursor: string | null;
}

export interface ChatHistoryPort {
  loadHistory(input: {
    conversationId: ConversationId;
    cursor: string | null;
    limit: number;
    signal?: AbortSignal;
  }): Promise<MessagePage>;
}

export interface SendMessageInput {
  pokeTargetId?: string;
  content: string;
  quotedMessageId?: string | undefined;
  clientMessageId: string;
}
export interface ChatSendPort {
  send(input: SendMessageInput, signal: AbortSignal): Promise<ReceivedMessage>;
}
export class ChatMutedError extends Error {
  constructor() {
    super('你已被禁言，暂时无法发送消息');
    this.name = 'ChatMutedError';
  }
}
export type {
  LuckyBagDetail,
  LuckyBagRecord,
  LuckyBagPort,
  LuckyBagCreateInput,
  LuckyBagFormValues,
} from './lucky-bag';
export { LuckyBagCreateError, validateLuckyBagForm } from './lucky-bag';
