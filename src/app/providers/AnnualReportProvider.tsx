import { Suspense, useRef, useState, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { annualReport } from '@/app/config/annual-report';
import { AnnualReportDialog, useReportSession } from '@/features/annual-report';
import { useAuth } from '@/features/auth';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { AnnualReportContext } from './annual-report-context';

export function AnnualReportProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const { key } = useLocation();
  // Temporarily limit the annual report preview to one account.
  const user = session.status === 'authenticated' && session.user.id === '1' ? session.user : null;
  const reportSession = useReportSession(annualReport, user?.id);
  const [opened, setOpened] = useState<{ id: string; route: string } | null>(null);
  const origin = useRef<HTMLElement | null>(null);
  const active = opened && user && opened.id === user.id && opened.route === key;
  if (opened && !active) setOpened(null);

  function close() {
    // A change of shell can replace the entire mobile header while the dialog is open.
    const triggers = document.querySelectorAll<HTMLButtonElement>(
      '[data-account-menu] button[aria-label="用户菜单"]',
    );
    origin.current =
      Array.from(triggers).find((button) => button.getClientRects().length > 0) ?? null;
    setOpened(null);
  }

  return (
    <AnnualReportContext.Provider
      value={user ? () => setOpened({ id: user.id, route: key }) : null}
    >
      {children}
      {active && (
        <Suspense fallback={<LoadingIndicator>正在打开年终总结…</LoadingIndicator>}>
          <AnnualReportDialog
            name={user.name}
            session={reportSession}
            returnFocusRef={origin}
            onClose={close}
          />
        </Suspense>
      )}
    </AnnualReportContext.Provider>
  );
}
