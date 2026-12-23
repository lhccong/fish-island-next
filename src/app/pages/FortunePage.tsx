import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { FortuneGame } from '@/app/components/FortuneGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function FortunePage() {
  const windowOpen = useIsGameWindowOpen('fortune');
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="fortune" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>每日摸鱼运势</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>每日摸鱼运势已在独立窗口中打开</p>
        ) : (
          <FortuneGame />
        ),
      }}
    />
  );
}
