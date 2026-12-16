import { HotBoardWorkspace } from '@/features/hot-board';
import { createHotBoardClient } from '@/infrastructure/hot-board';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { apiBaseUrl } from '@/app/config/api';
import { workspaceAppearance } from '@/app/config/workspace-appearance';
import { useAppearanceStore } from '@/features/appearance';
import { useAuth } from '@/features/auth';

const hotBoardClient = createHotBoardClient(apiBaseUrl);

export function HotBoardPage() {
  const { session } = useAuth();
  const skinId = useAppearanceStore((state) => state.skinId);
  const { shellId, decoration } = workspaceAppearance[skinId];
  const isTable = shellId === 'wps';
  return (
    <HotBoardWorkspace
      service={hotBoardClient}
      currentUser={session.status === 'authenticated' ? session.user : null}
      presentation={isTable ? 'table' : (decoration ?? 'cards')}
      renderLayout={(slots) => (
        <WorkspaceLayout
          slots={{ ...slots, scrollHeader: decoration === 'tide' && slots.contentKey === 'all' }}
          hideSidebar={isTable || decoration === 'classic'}
          hideDesktopHeader={decoration === 'classic' && slots.contentKey === 'all'}
          mobileNavigation={slots.contentKey === 'all' || isTable ? 'tabs' : 'hidden'}
        />
      )}
    />
  );
}
