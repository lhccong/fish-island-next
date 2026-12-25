import { BubblesGame } from '@/app/components/BubblesGame';
import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function BubblesPage() {
  const opened = useIsGameWindowOpen('bubbles');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="bubbles" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>海底泡泡龙</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>海底泡泡龙已在独立窗口中打开</p>
        ) : (
          <BubblesGame />
        ),
      }}
    />
  );
}
