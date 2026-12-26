import { expect, it, vi } from 'vitest';
import { createVerificationController } from './verification-controller';

const token = { name: 'synthetic', value: 'first' };

it('shares one challenge and detaches only the aborted request', async () => {
  const create = vi.fn(() => ({ puzzle: vi.fn(), verify: vi.fn() }));
  const controller = createVerificationController(() => token, create);
  const request = new AbortController();
  const first = controller.request(token, request.signal);
  const second = controller.request({ ...token });
  request.abort();
  expect(await first).toBe(false);
  expect(create).toHaveBeenCalledOnce();
  controller.store.getState().challenge!.finish(true);
  expect(await second).toBe(true);
  expect(controller.store.getState().challenge).toBeNull();
});

it('cancels on session change, last abort or close and ignores an old completion', async () => {
  let active = token;
  const controller = createVerificationController(
    () => active,
    () => ({ puzzle: vi.fn(), verify: vi.fn() }),
  );
  const first = controller.request(token);
  const stale = controller.store.getState().challenge!;
  active = { ...token, value: 'second' };
  controller.invalidate();
  expect(await first).toBe(false);
  const next = controller.request(active);
  stale.finish(true);
  controller.store.getState().challenge!.finish(false);
  expect(await next).toBe(false);
  const request = new AbortController();
  const last = controller.request(active, request.signal);
  request.abort();
  expect(await last).toBe(false);
  expect(controller.store.getState().challenge).toBeNull();
});
