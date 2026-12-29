import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { JadeGame } from '@/app/components/JadeGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function JadePage() {
  const opened = useIsGameWindowOpen('jade');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="jade" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>一刀暴富</h1>
          </div>
        ),
        content: opened ? (
          <p className={styles.windowNotice}>一刀暴富已在独立窗口中打开</p>
        ) : (
          <JadeGame />
        ),
      }}
    />
  );
}
