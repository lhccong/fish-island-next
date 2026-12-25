import { createSnakeSession, Snake } from '@/features/snake';
import { createSnakeStorage } from '@/infrastructure/snake';

const session = createSnakeSession(createSnakeStorage(() => window.localStorage));

export function SnakeGame({ active = true }: { active?: boolean }) {
  return <Snake session={session} active={active} />;
}
