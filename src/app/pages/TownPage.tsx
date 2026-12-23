import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { TownGame } from '@/app/components/TownGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function TownPage() {
  const windowOpen = useIsGameWindowOpen('town');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="town" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>摸鱼小镇</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>摸鱼小镇已在独立窗口中打开</p>
        ) : (
          <TownGame />
        ),
      }}
    />
  );
}
