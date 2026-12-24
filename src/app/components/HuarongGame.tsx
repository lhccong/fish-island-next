import { createHuarongSession, Huarong } from '@/features/huarong';
import { createHuarongStorage } from '@/infrastructure/huarong';

const session = createHuarongSession(createHuarongStorage(() => window.localStorage));
export function HuarongGame() {
  return <Huarong session={session} />;
}
