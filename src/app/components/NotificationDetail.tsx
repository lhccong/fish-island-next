import { useLocation, useNavigate } from 'react-router';
import { accountTools } from '@/app/config/account-tools';
import { adminPort } from '@/app/config/admin';
import { fishCircleService } from '@/app/config/fish-circle';
import type { AuthUser } from '@/domain/auth';
import type { CircleReminder } from '@/domain/fish-circle';
import { ReminderDetail } from '@/features/fish-circle';
import { CircleProviders } from './CircleProviders';

export default function NotificationDetail({
  reminder,
  user,
  onClose,
}: {
  reminder: CircleReminder;
  user: AuthUser;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  return (
    <CircleProviders>
      <ReminderDetail
        reminder={reminder}
        service={fishCircleService}
        user={user}
        onClose={onClose}
        backLabel={pathname === '/moments/fish-circle' ? '返回鱼小圈' : '返回原页面'}
        onViewUser={(id) => navigate(`/moments/fish-circle?userId=${encodeURIComponent(id)}`)}
        reminderActions={{
          followPort: accountTools,
          releaseScriptMark: (id, signal) => adminPort.markScript(id, false, signal),
        }}
      />
    </CircleProviders>
  );
}
