import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { GameCatalog } from '@/features/games';
import { useGameWindows } from '@/app/components/game-windows-context';
import { useNavigate } from 'react-router';
import styles from './GamesPage.module.css';

export function GamesPage() {
  const openGame = useGameWindows();
  const navigate = useNavigate();
  return (
    <WorkspaceLayout
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        sidebar: <DiscoveryNavigation />,
        header: (
          <>
            <div className={styles.header}>
              <h1>游戏</h1>
              <span>找点乐趣，轻松摸鱼</span>
            </div>
          </>
        ),
        content: (
          <GameCatalog
            onPlay={() => navigate('/game/life')}
            onTown={() => navigate('/game/town')}
            onJade={() => navigate('/game/jade')}
            onSurvivor={() => navigate('/game/survivor')}
            onBubbles={() => navigate('/game/bubbles')}
            onMatchThree={() => navigate('/game/match-three')}
            onHuarong={() => navigate('/game/huarong')}
            onSnake={() => navigate('/game/snake')}
            onFishSweep={() => navigate('/game/fishSweep')}
            onSolitaire={() => navigate('/game/solitaire')}
            onFortune={() => navigate('/game/fortune')}
            onScratch={() => navigate('/game/scratch')}
            onMerge2048={() => navigate('/game/2048')}
            onDarkRoom={() => navigate('/game/darkRoom')}
            onStock={() => navigate('/game/stock')}
            onFarm={() => navigate('/game/farm')}
            onGomoku={() => navigate('/game/piece')}
            onXiangqi={() => navigate('/game/chineseChess')}
            onDraw={() => navigate('/game/draw')}
            onLandlords={() => navigate('/game/landlords')}
            onUndercover={() => navigate('/game/undercover')}
            onWindow={openGame}
          />
        ),
      }}
    />
  );
}
