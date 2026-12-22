import { useAuth } from '@/features/auth';
import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { GameWindowLauncher } from '@/app/components/GameWindowLauncher';
import { useIsGameWindowOpen } from '@/app/components/game-windows-context';
import { ScratchGame } from '@/app/components/ScratchGame';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import styles from './GamesPage.module.css';

export function ScratchPage() {
  const windowOpen = useIsGameWindowOpen('scratch');
  const { session } = useAuth();
  if (session.status !== 'authenticated') return null;
  return (
    <WorkspaceLayout
      headerAction={<GameWindowLauncher game="scratch" />}
      sidebarLabel="发现导航"
      mobileHeader="back-only"
      slots={{
        status: null,
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>摸鱼刮刮乐</h1>
          </div>
        ),
        content: windowOpen ? (
          <p className={styles.windowNotice}>摸鱼刮刮乐已在独立窗口中打开</p>
        ) : (
          <ScratchGame key={session.user.id} userId={session.user.id} />
        ),
      }}
    />
  );
}
