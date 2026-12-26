import { useEffect } from 'react';
import { BrowserRouter } from 'react-router';
import { WebsiteSettingsProvider } from '@/app/providers/WebsiteSettingsProvider';
import { SkinProvider } from '@/app/providers/SkinProvider';
import { AuthProvider } from '@/features/auth';
import { authController } from '@/app/config/auth';
import { AppRoutes } from '@/app/AppRoutes';
import { ChatConnectionProvider } from '@/app/providers/ChatConnectionProvider';
import { NotificationSessionProvider } from '@/app/providers/NotificationSessionProvider';
import { SignInSessionProvider } from '@/app/providers/SignInSessionProvider';
import { AnnualReportProvider } from '@/app/providers/AnnualReportProvider';
import { PageFooterProvider } from '@/shared/ui/PageFooter';
import { trackFocusInput } from '@/shared/ui/FocusOutline';
import { WindowDock } from '@/shared/ui/FloatingWindow';
import { SiteFooter } from '@/app/components/SiteFooter';
import { AccountVerification } from '@/app/components/AccountVerification';
import { BroadcastSession } from '@/app/components/BroadcastSession';
import { MobileViewport } from '@/app/components/MobileViewport';
import { PwaUpdateNotice } from '@/app/pwa';

export function App() {
  useEffect(() => trackFocusInput(document), []);
  return (
    <BrowserRouter>
      <MobileViewport />
      <WebsiteSettingsProvider />
      <AuthProvider controller={authController}>
        <ChatConnectionProvider>
          <SkinProvider>
            <AccountVerification />
            <BroadcastSession />
            <PwaUpdateNotice />
            <NotificationSessionProvider>
              <SignInSessionProvider>
                <PageFooterProvider footer={<SiteFooter />}>
                  <WindowDock>
                    <AnnualReportProvider>
                      <AppRoutes />
                    </AnnualReportProvider>
                  </WindowDock>
                </PageFooterProvider>
              </SignInSessionProvider>
            </NotificationSessionProvider>
          </SkinProvider>
        </ChatConnectionProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
