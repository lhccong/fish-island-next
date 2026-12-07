import { useEffect, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import type { AuthUser } from '@/domain/auth';
import {
  CircleUserCardProvider,
  CommentEmoticonsProvider,
  IslandCircleProvider,
} from '@/features/fish-circle';
import { useUserCard } from '@/features/chat';
import { fishCircleService } from '@/app/config/fish-circle';
import { chatEmoticons } from '@/app/config/chat';
import { IslandSidebarContext } from './island-sidebar-context';
import { useAppearanceStore } from '@/features/appearance';
import { CircleMusicBridge } from './CircleMusicBridge';
import { CircleShareBridge } from './CircleShareBridge';

export function IslandSidebarProvider({ user, children }: { user: AuthUser; children: ReactNode }) {
  const [tab, setTab] = useState<'notebook' | 'circle'>('circle');
  const [visited, setVisited] = useState(
    () =>
      ['pixel-island', 'moyu-island'].includes(useAppearanceStore.getState().skinId) &&
      window.matchMedia('(min-width: 761px)').matches,
  );
  const [editing, setEditing] = useState(false);
  const navigate = useNavigate();
  const openUserCard = useUserCard();
  useEffect(() => {
    const media = window.matchMedia('(min-width: 761px)');
    const activateVisibleSidebar = () => {
      if (
        media.matches &&
        ['pixel-island', 'moyu-island'].includes(useAppearanceStore.getState().skinId)
      )
        setVisited(true);
    };
    const unsubscribe = useAppearanceStore.subscribe(activateVisibleSidebar);
    media.addEventListener('change', activateVisibleSidebar);
    return () => {
      unsubscribe();
      media.removeEventListener('change', activateVisibleSidebar);
    };
  }, []);
  return (
    <IslandSidebarContext.Provider
      value={{
        tab,
        setTab: (next) => {
          setTab(next);
          if (next === 'circle') setVisited(true);
        },
        editing,
        setEditing,
        visited,
        activate: () => setVisited(true),
      }}
    >
      <CircleShareBridge>
        <CircleUserCardProvider value={openUserCard}>
          <CircleMusicBridge>
            <CommentEmoticonsProvider value={chatEmoticons}>
              <IslandCircleProvider
                user={user}
                service={fishCircleService}
                active={visited}
                onViewUser={(id) =>
                  navigate(`/moments/fish-circle?userId=${encodeURIComponent(id)}`)
                }
              >
                {children}
              </IslandCircleProvider>
            </CommentEmoticonsProvider>
          </CircleMusicBridge>
        </CircleUserCardProvider>
      </CircleShareBridge>
    </IslandSidebarContext.Provider>
  );
}
