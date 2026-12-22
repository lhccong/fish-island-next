import { lazy, Suspense } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { GameErrorBoundary } from './GameErrorBoundary';
import styles from './PublicGamePage.module.css';

const DrawPage = lazy(() => import('@/app/pages/DrawPage').then((m) => ({ default: m.DrawPage })));
const UndercoverPage = lazy(() =>
  import('@/app/pages/UndercoverPage').then((m) => ({ default: m.UndercoverPage })),
);
const LifeGamePage = lazy(() =>
  import('@/app/pages/LifeGamePage').then((m) => ({ default: m.LifeGamePage })),
);
const DarkRoomPage = lazy(() =>
  import('@/app/pages/DarkRoomPage').then((m) => ({ default: m.DarkRoomPage })),
);
const Merge2048Page = lazy(() =>
  import('@/app/pages/Merge2048Page').then((m) => ({ default: m.Merge2048Page })),
);
const XiangqiPage = lazy(() =>
  import('@/app/pages/XiangqiPage').then((m) => ({ default: m.XiangqiPage })),
);

const publicGames = {
  scratch: lazy(() => import('@/app/pages/ScratchPage').then((m) => ({ default: m.ScratchPage }))),
  '2048': Merge2048Page,
  xiangqi: XiangqiPage,
  darkRoom: DarkRoomPage,
  undercover: UndercoverPage,
  draw: DrawPage,
  life: LifeGamePage,
};

export function PublicGamePage({ game }: { game: keyof typeof publicGames }) {
  const Page = publicGames[game];
  return (
    <GameErrorBoundary key={game}>
      {game === 'scratch' || game === '2048' || game === 'xiangqi' ? (
        <Suspense
          fallback={
            <main className={styles.loading}>
              <LoadingIndicator>
                正在打开
                {game === 'scratch' ? '摸鱼刮刮乐' : game === 'xiangqi' ? '中国象棋' : ' 2048'}…
              </LoadingIndicator>
            </main>
          }
        >
          <Page />
        </Suspense>
      ) : (
        <Page />
      )}
    </GameErrorBoundary>
  );
}
