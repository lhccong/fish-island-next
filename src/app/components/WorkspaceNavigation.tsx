import {
  Compass,
  MessageCircle,
  MessagesSquare,
  ContactRound,
  BookOpen,
  Heart,
  Gamepad2,
  Store,
  Info,
  Trophy,
  Flame,
  Wrench,
} from 'lucide-react';
import { Link, NavLink, useLocation } from 'react-router';
import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ThemePicker, useWebsiteSettingsStore } from '@/features/appearance';
import type { ShellId, WorkspaceNavigationLayout } from '@/shells/contracts';
import { defaultToolPath, findTool } from '@/app/config/tools';
import { WpsChrome } from './WpsChrome';
import { WpsOfficeTools } from './WpsOfficeTools';
import styles from './WorkspaceNavigation.module.css';
import { WorkspaceAccount } from './WorkspaceAccount';
import { PixelIcon } from '@/shared/ui/PixelIcon';
import { AdminEntry } from './AdminEntry';
import { WorkspaceSignIn } from './WorkspaceSignIn';

export function WorkspaceNavigation({
  mobileTabs,
  headerActions,
  shellId,
  layout,
  ribbonAction,
  notifications,
}: {
  mobileTabs: boolean;
  headerActions: HTMLDivElement | null;
  shellId: ShellId;
  layout: WorkspaceNavigationLayout;
  ribbonAction?: ReactNode;
  notifications: ReactNode;
}) {
  const location = useLocation();
  const expanded = layout === 'side' || layout === 'topbar';
  const HotIcon = shellId === 'whale-bay' ? Flame : ContactRound;
  const siteName = useWebsiteSettingsStore((state) => state.identity.name);
  const signIn = (
    <WorkspaceSignIn
      presentation={shellId === 'moyu-island' ? 'classic' : 'default'}
      className={(headerActions ? styles.headerSignIn : styles.item) ?? ''}
      label={
        !headerActions && (shellId === 'pixel-island' || layout === 'side') ? '签到' : undefined
      }
    />
  );
  const account = (
    <div className={styles.account} key="account">
      <WorkspaceAccount />
    </div>
  );
  const items = (
    <nav className={styles.items} aria-label="主要功能" key="items">
      <NavLink to="/" end className={styles.item ?? ''} aria-label="热榜">
        {shellId === 'pixel-island' ? (
          <PixelIcon name="flame" />
        ) : (
          <HotIcon size={23} aria-hidden="true" />
        )}
        <span>{shellId === 'moyu-island' ? '最新' : '热榜'}</span>
      </NavLink>
      <NavLink to="/chat" className={styles.item ?? ''} aria-label="聊天">
        {shellId === 'pixel-island' ? (
          <PixelIcon name="message" />
        ) : (
          <MessageCircle size={23} aria-hidden="true" />
        )}
        <span>{shellId === 'moyu-island' ? '鱼窝' : '聊天'}</span>
      </NavLink>
      <Link
        to="/moments/fish-circle"
        className={`${styles.item} ${styles.desktopEntry}`}
        aria-label="鱼小圈"
        aria-current={
          (!expanded &&
            (location.pathname.startsWith('/discover/') ||
              location.pathname === '/discover' ||
              location.pathname === '/reader' ||
              location.pathname.startsWith('/post') ||
              location.pathname === '/about' ||
              location.pathname.startsWith('/rank/') ||
              location.pathname === '/pet' ||
              location.pathname.startsWith('/game/'))) ||
          location.pathname === '/moments/fish-circle'
            ? 'page'
            : undefined
        }
      >
        {shellId === 'pixel-island' ? (
          <PixelIcon name="palm" />
        ) : (
          <Compass size={23} aria-hidden="true" />
        )}
        <span>鱼小圈</span>
      </Link>
      <NavLink to="/discover" className={`${styles.item} ${styles.mobileEntry}`} aria-label="发现">
        {shellId === 'pixel-island' ? (
          <PixelIcon name="palm" />
        ) : (
          <Compass size={23} aria-hidden="true" />
        )}
        <span>发现</span>
      </NavLink>
      {layout !== 'side' && <AdminEntry placement="rail" />}
      {expanded && (
        <div className={styles.classicLinks}>
          {[
            { to: '/post', name: '岛闻', icon: MessagesSquare },
            { to: '/reader', name: '阅读', icon: BookOpen },
            { to: '/pet', name: '宠物', icon: Heart },
            { to: '/discover/games', name: '游戏', icon: Gamepad2 },
            { to: '/utils/avatar-frames', name: '商店', icon: Store },
            { to: '/discover/achievements', name: '成就', icon: Trophy },
          ].map(({ to, name, icon: Icon }) => (
            <NavLink key={to} to={to} className={styles.item ?? ''}>
              <Icon size={16} aria-hidden="true" />
              <span>{name}</span>
            </NavLink>
          ))}
        </div>
      )}
      {expanded && (
        <>
          <NavLink to="/rank/reward" className={`${styles.item} ${styles.desktopEntry}`}>
            <Info size={16} aria-hidden="true" />
            <span>关于</span>
          </NavLink>
          <Link
            to={defaultToolPath}
            className={`${styles.item} ${styles.desktopEntry}`}
            aria-current={findTool(location.pathname) ? 'page' : undefined}
          >
            <Wrench size={16} aria-hidden="true" />
            <span>工具</span>
          </Link>
        </>
      )}
      {layout === 'side' && <AdminEntry placement="rail" />}
      {!mobileTabs && signIn}
    </nav>
  );
  if (mobileTabs) {
    return (
      <div className={styles.navigation} data-shell={shellId} data-layout={layout} data-tabs-only>
        {items}
        {headerActions &&
          createPortal(
            <>
              {signIn}
              {notifications}
              <ThemePicker />
              <WorkspaceAccount />
            </>,
            headerActions,
          )}
      </div>
    );
  }
  return (
    <div className={styles.navigation} data-shell={shellId} data-layout={layout}>
      {expanded && (
        <Link to="/" className={styles.classicBrand} title={siteName}>
          <img src="/skins/moyu-island/logo.png?v=moyudao-4" alt="" />
          <span>{siteName}</span>
        </Link>
      )}
      {shellId === 'wps' && <WpsChrome />}
      {layout === 'side'
        ? [items, account]
        : [
            account,
            shellId === 'wps' && ribbonAction && (
              <div className={styles.ribbonAction} key="ribbon">
                {ribbonAction}
              </div>
            ),
            items,
          ]}
      <div className={styles.bottom}>
        {notifications}
        <ThemePicker presentation={shellId === 'wps' ? 'ribbon' : 'rail'} />
      </div>
      {shellId === 'wps' && <WpsOfficeTools />}
    </div>
  );
}
