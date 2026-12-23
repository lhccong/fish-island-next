import { createSolitaireSession, Solitaire } from '@/features/solitaire';
import { createSolitaireStorage } from '@/infrastructure/solitaire';

const session = createSolitaireSession(createSolitaireStorage(() => window.localStorage));

export function SolitaireGame() {
  return <Solitaire session={session} />;
}
