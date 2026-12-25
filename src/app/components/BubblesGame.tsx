import { Bubbles, createBubbleSession } from '@/features/bubbles';
import { createBubbleStorage } from '@/infrastructure/bubbles';

const session = createBubbleSession(createBubbleStorage(() => window.localStorage));
export function BubblesGame() {
  return <Bubbles session={session} />;
}
