import { createJadeSession, Jade } from '@/features/jade';
import { createJadeStorage } from '@/infrastructure/jade';

const session = createJadeSession(createJadeStorage(() => window.localStorage));

export function JadeGame() {
  return <Jade session={session} />;
}
