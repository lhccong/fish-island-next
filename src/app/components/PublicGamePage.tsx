import { lazy, Suspense } from 'react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { GameErrorBoundary } from './GameErrorBoundary';
import { gameTitles } from './game-windows-context';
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
  jade: lazy(() => import('@/app/pages/JadePage').then((m) => ({ default: m.JadePage }))),
  survivor: lazy(() =>
    import('@/app/pages/SurvivorPage').then((m) => ({ default: m.SurvivorPage })),
  ),
  matchThree: lazy(() =>
    import('@/app/pages/MatchThreePage').then((m) => ({ default: m.MatchThreePage })),
  ),
  bubbles: lazy(() => import('@/app/pages/BubblesPage').then((m) => ({ default: m.BubblesPage }))),
  huarong: lazy(() => import('@/app/pages/HuarongPage').then((m) => ({ default: m.HuarongPage }))),
  snake: lazy(() => import('@/app/pages/SnakePage').then((m) => ({ default: m.SnakePage }))),
  solitaire: lazy(() =>
    import('@/app/pages/SolitairePage').then((m) => ({ default: m.SolitairePage })),
  ),
  town: lazy(() => import('@/app/pages/TownPage').then((m) => ({ default: m.TownPage }))),
  fishSweep: lazy(() =>
    import('@/app/pages/FishSweepPage').then((m) => ({ default: m.FishSweepPage })),
  ),
  fortune: lazy(() => import('@/app/pages/FortunePage').then((m) => ({ default: m.FortunePage }))),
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
      {game === 'scratch' ||
      game === '2048' ||
      game === 'xiangqi' ||
      game === 'fortune' ||
      game === 'town' ||
      game === 'jade' ||
      game === 'survivor' ||
      game === 'bubbles' ||
      game === 'matchThree' ||
      game === 'huarong' ||
      game === 'snake' ||
      game === 'fishSweep' ||
      game === 'solitaire' ? (
        <Suspense
          fallback={
            <main className={styles.loading}>
              <LoadingIndicator>
                正在打开
                {game === '2048' ? ' 2048' : gameTitles[game]}…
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
