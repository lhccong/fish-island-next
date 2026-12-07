import type { ReactNode } from 'react';
import type { Moment } from '@/domain/fish-circle';
import { CircleShareProvider } from '@/features/fish-circle';
import { ShareToChatButton } from './ShareToChatButton';

function renderMomentShare(moment: Moment) {
  return (
    <ShareToChatButton kind="moment" id={moment.id} title={`${moment.userName || '岛友'}的动态`} />
  );
}

export function CircleShareBridge({ children }: { children: ReactNode }) {
  return <CircleShareProvider value={renderMomentShare}>{children}</CircleShareProvider>;
}
