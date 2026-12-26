import { apiFetch } from '@/infrastructure/http';
import { createMusicClient } from '@/third-party/music';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { apiBaseUrl } from './api';
import { authController } from './auth';

const vault = createBrowserSessionVault(apiBaseUrl);

export const musicPort = createMusicClient(
  apiBaseUrl,
  () => vault.read(),
  () => void authController.restore(true),
  apiFetch,
);
