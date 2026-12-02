import { createForumClient } from '@/infrastructure/forum';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { apiBaseUrl } from './api';
import { authController } from './auth';
import { createTencentForumMap } from './tencent-forum-map';
const vault = createBrowserSessionVault(apiBaseUrl);
export const forumMap = createTencentForumMap(
  `${apiBaseUrl.replace(/\/+$/, '')}/api/post/map-service`,
  import.meta.env.VITE_TENCENT_MAP_DARK_STYLE_ID?.trim() || '',
);
export const forumService = createForumClient(
  apiBaseUrl,
  () => vault.read(),
  () => {
    void authController.restore(true);
  },
);
