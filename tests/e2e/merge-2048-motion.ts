import { expect, type Locator, type Page } from '@playwright/test';

export async function swipe(page: Page, x: number, y: number, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + dx / 2, y: y + dy / 2 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + dx, y: y + dy }],
  });
  // Complete the drag before releasing so the next tap is a separate gesture.
  await page.waitForTimeout(120);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

interface TileAnimation {
  effect: string;
  offset: number;
}

export async function observeTileAnimation(board: Locator) {
  await board.evaluate((element) => {
    const trace: TileAnimation[] = [];
    element.addEventListener('animationstart', ({ target }) => {
      if (!(target instanceof HTMLElement) || !target.dataset.effect) return;
      const offset =
        target.getBoundingClientRect().left - target.parentElement!.getBoundingClientRect().left;
      trace.push({ effect: target.dataset.effect, offset });
      element.setAttribute('data-test-motion', JSON.stringify(trace));
    });
  });
  const read = async () =>
    JSON.parse((await board.getAttribute('data-test-motion')) ?? '[]') as TileAnimation[];
  let settled: TileAnimation[] = [];
  return {
    async assertLeftMove() {
      await expect
        .poll(async () => (await read()).map(({ effect }) => effect))
        .toEqual(expect.arrayContaining(['slide', 'merge-source', 'merge', 'spawn']));
      const trace = await read();
      const first = (effect: string) => trace.findIndex((event) => event.effect === effect);
      expect(trace.some(({ effect, offset }) => effect === 'slide' && offset > 12)).toBe(true);
      expect(trace.some(({ effect, offset }) => effect === 'merge-source' && offset > 12)).toBe(
        true,
      );
      expect(first('merge')).toBeGreaterThan(first('merge-source'));
      expect(first('spawn')).toBeGreaterThan(first('slide'));
      await expect(board.locator('[data-effect]')).toHaveCount(0);
      settled = await read();
    },
    async assertNoMoreAnimations() {
      await expect(board.locator('[data-effect]')).toHaveCount(0);
      expect(await read()).toEqual(settled);
    },
  };
}
