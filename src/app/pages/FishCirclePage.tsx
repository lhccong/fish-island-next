import { FishCircleWorkspace } from '@/features/fish-circle';
import { CircleProviders } from '@/app/components/CircleProviders';
import { useAuth } from '@/features/auth';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { fishCircleService } from '@/app/config/fish-circle';
import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
export function FishCirclePage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const { state } = useLocation();
  const [params, setParams] = useSearchParams();
  const targetId = params.get('userId') || '';
  const momentId = params.get('momentId') || '';
  if (session.status !== 'authenticated') return null;
  return (
    <CircleProviders>
      <FishCircleWorkspace
        key={`${session.user.id}:${targetId}`}
        initialUserId={targetId}
        sharedMomentId={momentId}
        onOpenMoment={(id) => {
          const next = new URLSearchParams(params);
          next.set('momentId', id);
          setParams(next, { state: { fromCirclePins: true } });
        }}
        onCloseSharedMoment={() => {
          if (state?.fromCirclePins) {
            void navigate(-1);
            return;
          }
          const next = new URLSearchParams(params);
          next.delete('momentId');
          setParams(next, { replace: true });
        }}
        user={session.user}
        service={fishCircleService}
        onExit={() => navigate('/discover')}
        renderDiscoveryNavigation={(circleEntry) => (
          <DiscoveryNavigation circleEntry={circleEntry} />
        )}
        renderLayout={(slots) => (
          <WorkspaceLayout
            sidebarLabel="鱼小圈导航"
            hideMobileHeader
            mobileNavigation="tabs"
            slots={slots}
          />
        )}
      />
    </CircleProviders>
  );
}
