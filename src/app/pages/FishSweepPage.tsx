import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { FishSweepGame } from '@/app/components/FishSweepGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function FishSweepPage() {
  const windowOpen = useIsGameWindowOpen('fishSweep');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="fishSweep" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>扫鱼</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>扫鱼已在独立窗口中打开</p>
        ) : (
          <FishSweepGame />
        ),
      }}
    />
  );
}
