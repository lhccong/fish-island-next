import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { XiangqiGame } from '@/app/components/XiangqiGame';
import styles from './GamesPage.module.css';

export function XiangqiPage() {
  const windowOpen = useIsGameWindowOpen('xiangqi');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="xiangqi" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>中国象棋</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>中国象棋已在独立窗口中打开</p>
        ) : (
          <XiangqiGame />
        ),
      }}
    />
  );
}
