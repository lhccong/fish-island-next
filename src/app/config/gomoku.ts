import { createGomokuController } from '@/features/gomoku';
import { gameRealtime } from '@/app/config/game-realtime';
import { authController } from '@/app/config/auth';

export const gomokuController = createGomokuController(gameRealtime.port);
const syncAccount = () => {
  const session = authController.store.getState().session;
  if (session.status === 'authenticated') gomokuController.start(session.user.id);
  else gomokuController.reset();
};
syncAccount();
const unsubscribe = authController.store.subscribe(syncAccount);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unsubscribe();
    gomokuController.dispose();
  });
