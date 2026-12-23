import { createFishSweepSession, FishSweep } from '@/features/fish-sweep';
import { createFishSweepStorage } from '@/infrastructure/fish-sweep';

const session = createFishSweepSession(createFishSweepStorage(() => window.localStorage));

export function FishSweepGame() {
  return <FishSweep session={session} />;
}
