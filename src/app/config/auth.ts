import { createAuthController, createVerificationController } from '@/features/auth';
import {
  createAuthClient,
  createBrowserSessionVault,
  createVerificationPort,
} from '@/infrastructure/auth';
import { bindApiVerification } from '@/infrastructure/http';
import { apiBaseUrl } from '@/app/config/api';

const vault = createBrowserSessionVault(apiBaseUrl);
export const authController = createAuthController(createAuthClient(apiBaseUrl), vault);

function readSession() {
  try {
    return vault.read();
  } catch {
    // 禁用存储时仍允许匿名页面使用公开服务。
    return null;
  }
}

export const verification = createVerificationController(readSession, (token) =>
  createVerificationPort(apiBaseUrl, token, readSession, () => {
    verification.store.getState().challenge?.finish(false);
    void authController.restore(true);
  }),
);
const unbind = bindApiVerification({
  baseUrl: apiBaseUrl,
  session: readSession,
  request: verification.request,
});
const unsubscribe = authController.store.subscribe(verification.invalidate);
if (import.meta.hot)
  import.meta.hot.dispose(() => {
    unbind();
    unsubscribe();
    verification.store.getState().challenge?.finish(false);
  });
