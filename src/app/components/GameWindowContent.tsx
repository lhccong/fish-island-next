import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { lazy, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { farmService } from '@/app/config/farm';
import { petCardCollection, petService } from '@/app/config/pet';
import { stockService } from '@/app/config/stock';
import { useAuth } from '@/features/auth';
import { Button } from '@/shared/ui/Button';
import type { GameId } from './game-windows-context';
import { useGameWindows } from './game-windows-context';

const FarmWorkspace = lazy(() =>
  import('@/features/farm').then((m) => ({ default: m.FarmWorkspace })),
);
const PetWorkspace = lazy(() =>
  import('@/features/pet').then((m) => ({ default: m.PetWorkspace })),
);
const LifeGame = lazy(() => import('@/features/life').then((m) => ({ default: m.LifeGame })));
const StockWorkspace = lazy(() =>
  import('@/features/stock').then((m) => ({ default: m.StockWorkspace })),
);
const GomokuGame = lazy(() => import('./GomokuGame').then((m) => ({ default: m.GomokuGame })));
const XiangqiGame = lazy(() => import('./XiangqiGame').then((m) => ({ default: m.XiangqiGame })));
const DrawGame = lazy(() => import('./DrawGame').then((m) => ({ default: m.DrawGame })));
const LandlordsGame = lazy(() =>
  import('./LandlordsGame').then((m) => ({ default: m.LandlordsGame })),
);
const UndercoverGame = lazy(() =>
  import('./UndercoverGame').then((m) => ({ default: m.UndercoverGame })),
);
const DarkRoomGame = lazy(() =>
  import('./DarkRoomGame').then((m) => ({ default: m.DarkRoomGame })),
);
const ScratchGame = lazy(() => import('./ScratchGame').then((m) => ({ default: m.ScratchGame })));
const TownGame = lazy(() => import('./TownGame').then((m) => ({ default: m.TownGame })));
const JadeGame = lazy(() => import('./JadeGame').then((m) => ({ default: m.JadeGame })));
const SurvivorGame = lazy(() =>
  import('./SurvivorGame').then((m) => ({ default: m.SurvivorGame })),
);
const BubblesGame = lazy(() => import('./BubblesGame').then((m) => ({ default: m.BubblesGame })));
const MatchThreeGame = lazy(() =>
  import('./MatchThreeGame').then((m) => ({ default: m.MatchThreeGame })),
);
const HuarongGame = lazy(() => import('./HuarongGame').then((m) => ({ default: m.HuarongGame })));
const SnakeGame = lazy(() => import('./SnakeGame').then((m) => ({ default: m.SnakeGame })));
const FishSweepGame = lazy(() =>
  import('./FishSweepGame').then((m) => ({ default: m.FishSweepGame })),
);
const SolitaireGame = lazy(() =>
  import('./SolitaireGame').then((m) => ({ default: m.SolitaireGame })),
);
const FortuneGame = lazy(() => import('./FortuneGame').then((m) => ({ default: m.FortuneGame })));
const Merge2048Game = lazy(() =>
  import('./Merge2048Game').then((m) => ({ default: m.Merge2048Game })),
);

export function GameWindowContent({
  game,
  active,
  onEscape,
}: {
  game: GameId;
  active: boolean;
  onEscape: () => void;
}) {
  const { session, restore, refreshUser } = useAuth();
  const open = useGameWindows();
  const navigate = useNavigate();
  const location = useLocation();
  const [detailCode, setDetailCode] = useState<string | null>(null);
  if (game === 'life') return <LifeGame />;
  if (game === 'town') return <TownGame />;
  if (game === 'jade') return <JadeGame />;
  if (game === 'survivor') return <SurvivorGame active={active} />;
  if (game === 'bubbles') return <BubblesGame />;
  if (game === 'matchThree') return <MatchThreeGame />;
  if (game === 'huarong') return <HuarongGame />;
  if (game === 'snake') return <SnakeGame active={active} />;
  if (game === 'fishSweep') return <FishSweepGame />;
  if (game === 'solitaire') return <SolitaireGame />;
  if (game === 'fortune') return <FortuneGame />;
  if (game === '2048') return <Merge2048Game />;
  if (game === 'xiangqi') return <XiangqiGame />;
  if (game === 'dark-room') return <DarkRoomGame onEscape={onEscape} />;
  if (game === 'draw') return <DrawGame />;
  if (game === 'undercover') return <UndercoverGame />;
  if (session.status === 'checking') return <LoadingIndicator>正在恢复登录状态…</LoadingIndicator>;
  if (session.status === 'error')
    return (
      <div role="alert">
        <p>{session.message}</p>
        <Button onClick={() => void restore()}>重试恢复登录</Button>
      </div>
    );
  if (session.status !== 'authenticated')
    return (
      <div>
        <p>登录后继续游戏，进度保存在账号中。</p>
        <Button
          onClick={() => navigate('/user/login', { state: { backgroundLocation: location } })}
        >
          登录后继续
        </Button>
      </div>
    );
  if (game === 'scratch') return <ScratchGame key={session.user.id} userId={session.user.id} />;
  if (game === 'gomoku') return <GomokuGame />;
  if (game === 'landlords') return <LandlordsGame />;
  if (game === 'farm')
    return <FarmWorkspace key={session.user.id} service={farmService} onPet={() => open('pet')} />;
  if (game === 'pet')
    return (
      <PetWorkspace
        key={session.user.id}
        service={petService}
        cardCollection={petCardCollection}
        userId={session.user.id}
        points={
          session.user.points === undefined
            ? undefined
            : session.user.points - (session.user.usedPoints ?? 0)
        }
        onBalanceChanged={refreshUser}
      />
    );
  return (
    <StockWorkspace
      key={session.user.id}
      service={stockService}
      detailCode={detailCode}
      onDetail={setDetailCode}
      onBack={() => setDetailCode(null)}
    />
  );
}
