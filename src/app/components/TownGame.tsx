import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { useAuth } from '@/features/auth';
import { TownGameView, TownPetContext } from '@/features/town';
import { PetSprite, usePetResource } from '@/features/pet';
import { petService } from '@/app/config/pet';
import type { TownService } from '@/domain/town';
import { createBrowserSessionVault } from '@/infrastructure/auth';
import { apiBaseUrl } from '@/app/config/api';
import { authController } from '@/app/config/auth';
import { createTownClient, createTownMock } from '@/infrastructure/town';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { Button } from '@/shared/ui/Button';
const vault = createBrowserSessionVault(apiBaseUrl);
const defaultPet = { name: '萝卜', url: 'https://oss.yucoder.cn/moyu/pet/luobo.webp' };

async function loadCompanion(signal: AbortSignal) {
  const pet = await petService.mine(signal);
  return pet ? { name: pet.name, url: pet.url } : defaultPet;
}

const guestCompanion = async () => defaultPet;

function TownSession({ service, guest }: { service: TownService; guest: boolean }) {
  const { pathname, search, key } = useLocation();
  const fishingRequest =
    pathname === '/game/town' && new URLSearchParams(search).get('panel') === 'fishing'
      ? key
      : null;
  const { state, reload } = usePetResource(guest ? guestCompanion : loadCompanion);
  const pet = state.status === 'ready' ? state.data : defaultPet;
  return (
    <TownPetContext
      value={
        state.status === 'loading'
          ? null
          : {
              name: pet.name,
              portrait: (
                <PetSprite
                  {...pet}
                  size={72}
                  loadingFallback={<LoadingIndicator compact>加载中…</LoadingIndicator>}
                />
              ),
              resting: <PetSprite {...pet} size={20} loadingFallback={false} />,
              walking: <PetSprite {...pet} size={21} action="run" loadingFallback={false} />,
              ...(state.status === 'error' && { retry: reload }),
            }
      }
    >
      <TownGameView service={service} guest={guest} fishingRequest={fishingRequest} />
    </TownPetContext>
  );
}

export function TownGame() {
  const { session, restore } = useAuth();
  const account = session.status === 'authenticated' ? String(session.user.id) : undefined;
  const service = useMemo<TownService>(() => {
    if (account === undefined) return createTownMock(() => window.localStorage);
    const client = createTownClient(
      apiBaseUrl,
      () => vault.read(),
      () => void authController.restore(true),
    );
    return {
      load: client.load,
      async submit(version, command) {
        const town = await client.submit(version, command);
        if (command.type === 'sellFish') {
          // The sale has committed. A profile refresh failure must not prompt another sale.
          void authController.refreshUser(AbortSignal.timeout(15000)).catch(() => undefined);
        }
        return town;
      },
    };
  }, [account]);
  if (session.status === 'checking') return <LoadingIndicator>正在恢复登录状态…</LoadingIndicator>;
  if (session.status === 'error')
    return (
      <div role="alert">
        {session.message}
        <Button onClick={() => void restore()}>重试恢复登录</Button>
      </div>
    );
  return (
    <TownSession
      key={account === undefined ? 'guest' : 'user:' + account}
      service={service}
      guest={account === undefined}
    />
  );
}
