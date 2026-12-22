import { useState } from 'react';
import { Scratch, createScratchSession } from '@/features/scratch';
import { createScratchClient } from '@/infrastructure/scratch';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { authController } from '@/app/config/auth';
import { apiBaseUrl } from '@/app/config/api';

const vault = createBrowserSessionVault(apiBaseUrl);
export function ScratchGame({ userId }: { userId: string }) {
  const [session] = useState(() =>
    createScratchSession(
      createScratchClient(
        apiBaseUrl,
        userId,
        () => vault.read(),
        () => {
          void authController.restore(true);
        },
      ),
      authController.refreshUser,
    ),
  );
  return <Scratch session={session} />;
}
