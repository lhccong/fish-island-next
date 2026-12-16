import { createAnnualReportClient } from '@/infrastructure/annual-report';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { apiBaseUrl } from './api';
import { authController } from './auth';

const vault = createBrowserSessionVault(apiBaseUrl);
export const annualReport = createAnnualReportClient(
  apiBaseUrl,
  () => vault.read(),
  () => {
    void authController.restore(true);
  },
);
