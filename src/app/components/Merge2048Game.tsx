import { create2048Session, Merge2048 } from '@/features/merge-2048';
import { createLocal2048Storage } from '@/infrastructure/merge-2048';

const session = create2048Session(createLocal2048Storage(() => window.localStorage));

export function Merge2048Game() {
  return <Merge2048 session={session} />;
}
