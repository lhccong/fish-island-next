import {
  CircleUserCardProvider,
  CommentEmoticonsProvider,
  FishCircleWorkspace,
} from '@/features/fish-circle';
import { chatEmoticons } from '@/app/config/chat';
import { accountTools } from '@/app/config/account-tools';
import { adminPort } from '@/app/config/admin';
import { useAuth } from '@/features/auth';
import { useUserCard } from '@/features/chat';
import { WorkspaceLayout } from '@/app/components/WorkspaceLayout';
import { fishCircleService } from '@/app/config/fish-circle';
import { DiscoveryNavigation } from '@/app/components/DiscoveryNavigation';
import { CircleMusicBridge } from '@/app/components/CircleMusicBridge';
import { CircleShareBridge } from '@/app/components/CircleShareBridge';
import { useNavigate, useSearchParams } from 'react-router';
export function FishCirclePage() {
  const { session } = useAuth();
  const navigate = useNavigate();
  const openUserCard = useUserCard();
  const [params, setParams] = useSearchParams();
  const targetId = params.get('userId') || '';
  const momentId = params.get('momentId') || '';
  if (session.status !== 'authenticated') return null;
  return (
    <CircleShareBridge>
      <CircleUserCardProvider value={openUserCard}>
        <CircleMusicBridge>
          <CommentEmoticonsProvider value={chatEmoticons}>
            <FishCircleWorkspace
              key={`${session.user.id}:${targetId}`}
              initialUserId={targetId}
              sharedMomentId={momentId}
              onCloseSharedMoment={() => {
                const next = new URLSearchParams(params);
                next.delete('momentId');
                setParams(next, { replace: true });
              }}
              user={session.user}
              service={fishCircleService}
              reminderActions={{
                followPort: accountTools,
                releaseScriptMark: (id, signal) => adminPort.markScript(id, false, signal),
              }}
              onExit={() => navigate('/discover')}
              renderDiscoveryNavigation={(circleEntry) => (
                <DiscoveryNavigation circleEntry={circleEntry} />
              )}
              renderLayout={(slots) => (
                <WorkspaceLayout sidebarLabel="鱼小圈导航" hideMobileHeader slots={slots} />
              )}
            />
          </CommentEmoticonsProvider>
        </CircleMusicBridge>
      </CircleUserCardProvider>
    </CircleShareBridge>
  );
}
