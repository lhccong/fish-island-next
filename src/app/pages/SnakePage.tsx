import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { SnakeGame } from '@/app/components/SnakeGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function SnakePage() {
  const opened = useIsGameWindowOpen('snake');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="snake" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>贪吃蛇</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>贪吃蛇已在独立窗口中打开</p>
        ) : (
          <SnakeGame />
        ),
      }}
    />
  );
}
