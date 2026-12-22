import { useAppearanceStore, useWebsiteSettingsStore } from '@/features/appearance';
import type { WorkspaceNavigationLayout, WorkspaceShellSlots } from '@/shells/contracts';
import { WechatShell } from '@/shells/wechat';
import { WorkspaceNavigation } from './WorkspaceNavigation';
import { Link, useLocation } from 'react-router';
import { ArrowLeft, ChevronLeft } from 'lucide-react';
import styles from './WorkspaceLayout.module.css';
import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import { useMobileViewport } from './use-mobile-viewport';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { AccountToolsHost } from './AccountToolsHost';
import { useWorkspaceNotifications } from './use-workspace-notifications';
import { workspaceAppearance } from '@/app/config/workspace-appearance';

const NotificationDetail = lazy(() => import('./NotificationDetail'));
type NotificationSlot = ReactNode | ((mobileNotification: ReactNode) => ReactNode);

export function WorkspaceLayout({
  slots,
  sidebarLabel,
  hideSidebar = false,
  centerContent,
  mobileNavigation,
  sidebarVariant,
  sidebarPosition = 'left',
  hideMobileHeader = false,
  hideDesktopHeader = false,
  mobileHeader = 'full',
  headerAction,
  ribbonAction,
}: {
  slots: Omit<WorkspaceShellSlots, 'navigation' | 'detail' | 'header' | 'content'> & {
    header: NotificationSlot;
    content: NotificationSlot;
  };
  sidebarLabel?: string;
  hideSidebar?: boolean;
  centerContent?: boolean;
  mobileNavigation?: 'tabs' | 'hidden';
  sidebarVariant?: 'default' | 'chat';
  sidebarPosition?: 'left' | 'right';
  hideMobileHeader?: boolean;
  hideDesktopHeader?: boolean;
  mobileHeader?: 'full' | 'back-only';
  headerAction?: ReactNode;
  ribbonAction?: ReactNode;
}) {
  const skinId = useAppearanceStore((state) => state.skinId);
  const sideMenu = useWebsiteSettingsStore(
    (state) => skinId === 'moyu-island' && state.menuPosition === 'side',
  );
  const { pathname } = useLocation();
  const notifications = useWorkspaceNotifications();
  const gamePage = pathname.startsWith('/game/');
  const adminPage = pathname.startsWith('/admin/');
  const backTo = adminPage
    ? '/admin'
    : pathname.startsWith('/game/stock/')
      ? '/game/stock'
      : gamePage
        ? '/discover/games'
        : pathname === '/chat'
          ? '/'
          : '/discover';
  const backLabel = adminPage
    ? '返回管理页'
    : pathname.startsWith('/game/stock/')
      ? '返回股市概览'
      : gamePage
        ? '返回游戏'
        : pathname === '/chat'
          ? '返回热榜'
          : '返回发现';
  const mobileRoot = pathname === '/' || pathname === '/discover' || pathname === '/user/login';
  const { shellId, decoration } = workspaceAppearance[skinId];
  const expandedNavigation = shellId === 'moyu-island' || shellId === 'whale-bay';
  const mobileNavigationMode = mobileNavigation ?? (mobileRoot ? 'tabs' : 'hidden');
  const isMobile = useMobileViewport();
  const mobileTabs = isMobile && mobileNavigationMode === 'tabs';
  const mobileNotification = isMobile ? notifications.entry : null;
  const header =
    typeof slots.header === 'function' ? slots.header(mobileNotification) : slots.header;
  const content =
    typeof slots.content === 'function' ? slots.content(mobileNotification) : slots.content;
  // The tide header moves inside the scroll area. Keep the same portal and open dialogs.
  const [actions] = useState(() => document.createElement('div'));
  const attachActions = useCallback(
    (slot: HTMLDivElement | null) => {
      if (slot) slot.appendChild(actions);
      else actions.remove();
    },
    [actions],
  );
  const headerActions = mobileTabs && mobileRoot ? actions : null;
  const navigationLayout: WorkspaceNavigationLayout = expandedNavigation
    ? sideMenu || shellId === 'whale-bay'
      ? 'side'
      : 'topbar'
    : shellId === 'wps'
      ? 'ribbon'
      : 'rail';
  return (
    <WechatShell
      {...(sidebarLabel ? { sidebarLabel } : {})}
      navigationLayout={navigationLayout}
      presentation={decoration ?? 'default'}
      showScene={pathname === '/' || pathname === '/chat' || pathname === '/discover'}
      hideSidebar={
        hideSidebar ||
        (expandedNavigation && !adminPage && pathname !== '/admin' && pathname !== '/chat')
      }
      centerContent={
        centerContent ??
        (skinId === 'moyu-island' &&
          pathname !== '/' &&
          pathname !== '/chat' &&
          !adminPage &&
          pathname !== '/admin')
      }
      {...(sidebarVariant ? { sidebarVariant } : {})}
      sidebarPosition={sidebarPosition}
      hideMobileHeader={hideMobileHeader}
      hideDesktopHeader={hideDesktopHeader}
      mainContentId={sidebarVariant === 'chat' && pathname !== '/chat' ? null : 'main-content'}
      mobileNavigation={mobileNavigationMode}
      slots={{
        ...slots,
        content,
        detail: notifications.detail && (
          <Suspense fallback={<LoadingIndicator>正在打开通知详情…</LoadingIndicator>}>
            <NotificationDetail key={notifications.detail.reminder.id} {...notifications.detail} />
          </Suspense>
        ),
        status: slots.status === undefined ? <AccountToolsHost /> : slots.status,
        header: (
          <div
            className={styles.header}
            data-mobile-header={mobileHeader}
            data-scrolling={slots.scrollHeader}
            data-island={shellId === 'pixel-island'}
          >
            {!mobileRoot && (
              <Link
                className={styles.back}
                data-game={gamePage}
                to={backTo}
                aria-label={backLabel}
                title={backLabel}
              >
                {gamePage ? (
                  <ArrowLeft size={18} aria-hidden="true" />
                ) : (
                  <ChevronLeft size={24} aria-hidden="true" />
                )}
              </Link>
            )}
            {headerAction && <div className={styles.headerAction}>{headerAction}</div>}
            <div className={styles.title}>
              {header ?? (mobileRoot && <h1 className={styles.mobileHeading}>今日热榜</h1>)}
            </div>
            {headerActions && <div className={styles.mobileActions} ref={attachActions} />}
          </div>
        ),
        navigation: (
          <WorkspaceNavigation
            mobileTabs={mobileTabs}
            headerActions={headerActions}
            notifications={isMobile && !headerActions ? null : notifications.entry}
            shellId={shellId}
            layout={navigationLayout}
            ribbonAction={ribbonAction}
          />
        ),
      }}
    />
  );
}
