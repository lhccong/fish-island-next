import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { Merge2048Game } from '@/app/components/Merge2048Game';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function Merge2048Page() {
  const windowOpen = useIsGameWindowOpen('2048');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="2048" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>2048</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>2048 已在独立窗口中打开</p>
        ) : (
          <Merge2048Game />
        ),
      }}
    />
  );
}
