import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { HuarongGame } from '@/app/components/HuarongGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function HuarongPage() {
  const opened = useIsGameWindowOpen('huarong');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="huarong" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>摸鱼华容道</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>摸鱼华容道已在独立窗口中打开</p>
        ) : (
          <HuarongGame />
        ),
      }}
    />
  );
}
