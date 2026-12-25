import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { MatchThreeGame } from '@/app/components/MatchThreeGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function MatchThreePage() {
  const opened = useIsGameWindowOpen('matchThree');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="matchThree" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>海岛消消乐</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>海岛消消乐已在独立窗口中打开</p>
        ) : (
          <MatchThreeGame />
        ),
      }}
    />
  );
}
