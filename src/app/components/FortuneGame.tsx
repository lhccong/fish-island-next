import { createFortuneSession, Fortune } from '@/features/fortune';
import { createFortuneStorage } from '@/infrastructure/fortune';

const session = createFortuneSession(createFortuneStorage(() => window.localStorage));

export function FortuneGame() {
  return <Fortune session={session} />;
}
