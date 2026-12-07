import { useLocation, useNavigate } from 'react-router';
import { ForumShareProvider, ForumWorkspace } from '@/features/forum';
import { useAuth } from '@/features/auth';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { forumMap, forumService } from '@/app/config/forum';
import { useAppearanceStore } from '@/features/appearance';
import { ShareToChatButton } from '@/app/components/ShareToChatButton';
import styles from './GamesPage.module.css';
export function ForumPage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const user = session.status === 'authenticated' ? session.user : null;
  const skin = useAppearanceStore((state) => state.skinId);
  const dark = useAppearanceStore((state) => state.colorMode === 'dark');
  const path = location.pathname.replace(/^\/post\/?/, '');
  const onLogin = () => navigate('/user/login', { state: { backgroundLocation: location } });
  return (
    <WorkspaceLayout
      sidebarLabel="发现导航"
      hideDesktopHeader
      {...(!path || (path === 'create' && user) ? { centerContent: false } : {})}
      mobileHeader={path ? 'full' : 'back-only'}
      slots={{
        sidebar: <DiscoveryNavigation />,
        header: (
          <div className={styles.header}>
            <h1>岛闻</h1>
          </div>
        ),
        contentScroll: false,
        content: (
          <ForumShareProvider
            value={(post, variant) => (
              <ShareToChatButton
                kind="post"
                id={post.id}
                title={post.title || '无标题帖子'}
                variant={variant ?? 'secondary'}
                onLogin={onLogin}
              />
            )}
          >
            <ForumWorkspace
              key={user?.id || 'guest'}
              service={forumService}
              map={forumMap}
              appearance={{ skin, dark }}
              user={user}
              path={path}
              onNavigate={navigate}
              onLogin={onLogin}
            />
          </ForumShareProvider>
        ),
      }}
    />
  );
}
