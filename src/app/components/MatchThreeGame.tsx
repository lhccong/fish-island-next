import { createMatchSession, MatchThree } from '@/features/match-three';
import { createMatchStorage } from '@/infrastructure/match-three';

const session = createMatchSession(createMatchStorage(() => window.localStorage));

export function MatchThreeGame() {
  return <MatchThree session={session} />;
}
