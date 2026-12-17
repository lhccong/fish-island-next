import { useState } from 'react';
import { useLocation } from 'react-router';
import { fishCircleService } from '@/app/config/fish-circle';
import type { CircleReminder } from '@/domain/fish-circle';
import { useAuth } from '@/features/auth';
import { NotificationLauncher } from '@/features/fish-circle/notifications';

export function useWorkspaceNotifications() {
  const { session } = useAuth();
  const location = useLocation();
  const [selection, setSelection] = useState<{
    scope: string;
    reminder: CircleReminder;
    trigger: HTMLButtonElement | null;
  } | null>(null);
  const user = session.status === 'authenticated' ? session.user : null;
  const scope = user ? `${user.id}:${location.key}` : '';
  if (selection && selection.scope !== scope) setSelection(null);
  if (!user) return { entry: null, detail: null };

  return {
    entry: (
      <NotificationLauncher
        key={scope}
        service={fishCircleService}
        onViewDetail={(reminder, trigger) => setSelection({ scope, reminder, trigger })}
      />
    ),
    detail:
      selection && selection.scope === scope
        ? {
            user,
            reminder: selection.reminder,
            onClose: () => {
              setSelection(null);
              // The mobile trigger becomes visible again after the header is restored.
              requestAnimationFrame(() => selection.trigger?.focus({ preventScroll: true }));
            },
          }
        : null,
  };
}
