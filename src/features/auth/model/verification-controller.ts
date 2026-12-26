import { createStore } from 'zustand/vanilla';
import type { SessionToken, VerificationPort } from '@/domain/auth';

interface Challenge {
  port: VerificationPort;
  finish(passed: boolean): void;
}

export function createVerificationController(
  session: () => SessionToken | null,
  createPort: (token: SessionToken | null) => VerificationPort,
) {
  const store = createStore<{ challenge: Challenge | null }>(() => ({ challenge: null }));
  const waiters = new Set<(passed: boolean) => void>();
  let owner: SessionToken | null = null;

  function invalidate() {
    if (!store.getState().challenge) return;
    const active = session();
    if (owner?.name !== active?.name || owner?.value !== active?.value)
      store.getState().challenge?.finish(false);
  }

  function request(token: SessionToken | null, signal?: AbortSignal) {
    invalidate();
    if (signal?.aborted) return Promise.resolve(false);
    if (!store.getState().challenge) {
      owner = token;
      const challenge: Challenge = {
        port: createPort(token),
        finish(passed) {
          if (store.getState().challenge !== challenge) return;
          owner = null;
          store.setState({ challenge: null });
          for (const done of waiters) done(passed);
        },
      };
      store.setState({ challenge });
    }
    return new Promise<boolean>((resolve) => {
      const done = (passed: boolean) => {
        waiters.delete(done);
        signal?.removeEventListener('abort', cancel);
        resolve(passed);
      };
      const cancel = () => {
        done(false);
        if (!waiters.size) store.getState().challenge?.finish(false);
      };
      waiters.add(done);
      signal?.addEventListener('abort', cancel, { once: true });
    });
  }

  return { store, request, invalidate };
}
