import { createSurvivorSession, Survivor } from '@/features/survivor';
import { createSurvivorStorage } from '@/infrastructure/survivor';

const session = createSurvivorSession(createSurvivorStorage(() => window.localStorage));
export function SurvivorGame({ active = true }: { active?: boolean }) {
  return <Survivor session={session} active={active} />;
}
