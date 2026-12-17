import type { ReactNode } from 'react';
import { chatEmoticons } from '@/app/config/chat';
import { useUserCard } from '@/features/chat';
import { CircleUserCardProvider, CommentEmoticonsProvider } from '@/features/fish-circle';
import { CircleMusicBridge } from './CircleMusicBridge';
import { CircleShareBridge } from './CircleShareBridge';

export function CircleProviders({ children }: { children: ReactNode }) {
  const openUserCard = useUserCard();
  return (
    <CircleShareBridge>
      <CircleUserCardProvider value={openUserCard}>
        <CircleMusicBridge>
          <CommentEmoticonsProvider value={chatEmoticons}>{children}</CommentEmoticonsProvider>
        </CircleMusicBridge>
      </CircleUserCardProvider>
    </CircleShareBridge>
  );
}
