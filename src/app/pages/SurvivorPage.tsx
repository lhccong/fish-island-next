import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { SurvivorGame } from '@/app/components/SurvivorGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function SurvivorPage() {
  const opened = useIsGameWindowOpen('survivor');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="survivor" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>摸鱼幸存者</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>摸鱼幸存者已在独立窗口中打开</p>
        ) : (
          <SurvivorGame />
        ),
      }}
    />
  );
}
