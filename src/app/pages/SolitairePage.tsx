import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { SolitaireGame } from '@/app/components/SolitaireGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function SolitairePage() {
  const windowOpen = useIsGameWindowOpen('solitaire');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="solitaire" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>摸鱼纸牌</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>摸鱼纸牌已在独立窗口中打开</p>
        ) : (
          <SolitaireGame />
        ),
      }}
    />
  );
}
