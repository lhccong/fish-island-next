import type { AuthUser } from '@/domain/auth';
import type { BlacklistPort } from '@/domain/account-tools';
import type { LuckyBagController } from './lucky-bag-controller';
import type { LuckyBagCreation } from './lucky-bag-creation';
import { createContext, useContext, type RefObject } from 'react';
import type { ChatDraft } from './chat-draft';
import type { ImageUploadController } from './image-upload-controller';
import type { EmoticonController } from './emoticon-controller';
import type { RedPacketController } from './red-packet-controller';
import type { RedPacketCreation } from './red-packet-creation';
import type { ChatRealtimeController } from './realtime-controller';
import type { useAvatarPreference } from './use-avatar-preference';
import type { useBigFishPreference } from './use-big-fish-preference';
import type { useBubblePreference } from './use-bubble-preference';
import type { useImagePreference } from './use-image-preference';

import type { MessageNavigation } from './message-navigation';
import type { ImageGeometry } from './image-geometry';
import type { AvatarCache } from './avatar-cache';

export const ChatRealtimeContext = createContext<{
  controller: ChatRealtimeController;
  blacklist: BlacklistPort;
  luckyBags: LuckyBagController;
  luckyBagCreation: LuckyBagCreation;
  navigation: MessageNavigation;
  userId: string;
  user?: AuthUser | undefined;
  avatarPreference: ReturnType<typeof useAvatarPreference>;
  bubblePreference: ReturnType<typeof useBubblePreference>;
  bigFishPreference: ReturnType<typeof useBigFishPreference>;
  imagePreference: ReturnType<typeof useImagePreference>;
  imageGeometry: ImageGeometry;
  avatarCache: AvatarCache;
  draft: ChatDraft;
  imageUpload: ImageUploadController;
  emoticons: EmoticonController;
  packets: RedPacketController;
  packetCreation: RedPacketCreation;
  composerRef: RefObject<HTMLDivElement | null>;
} | null>(null);
export function useChatRealtime() {
  const value = useContext(ChatRealtimeContext);
  if (!value) throw new Error('缺少聊天实时上下文');
  return value;
}
