import { expect, test } from '@playwright/test';
import { drawFixture } from './draw-fixture';
import { closeUndercoverFixture } from './undercover-fixture';

test.use({ hasTouch: true, isMobile: true });
test.afterEach(async ({ page }) => {
  await closeUndercoverFixture(page);
});
for (const width of [375, 390])
  test('触屏连续换笔、滑动与撤销 ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 900 });
    const fixture = await drawFixture(page);
    fixture.state.empty = false;
    fixture.state.delay = 0;
    fixture.releaseFirstLoad();
    await page.goto('/game/draw/synthetic-draw');
    await page.getByRole('button', { name: '开始游戏' }).click();
    const paper = page.locator('canvas[aria-label]');
    await expect(paper).toHaveAccessibleName('绘画画布，使用触屏或鼠标绘制');
    const session = await page.context().newCDPSession(page);
    const paintedRows = () =>
      paper.evaluate((e: HTMLCanvasElement) => {
        const context = e.getContext('2d')!;
        return Array.from({ length: 5 }, (_, i) =>
          context.getImageData(0, i * 120, 900, 120).data.some((c, j) => j % 4 === 3 && c > 0),
        );
      });
    async function touch(type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) {
      await session.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
      });
    }
    async function tap(name: string) {
      const button = page.getByRole('button', { name, exact: true });
      const area = (await button.boundingBox())!;
      await touch('touchStart', area.x + area.width / 2, area.y + area.height / 2);
      await page.waitForTimeout(80);
      await touch('touchEnd');
    }
    const box = (await paper.boundingBox())!;

    for (const [i, name] of ['圆笔', '毛笔', '马克笔', '喷枪', '彩虹笔'].entries()) {
      await tap(name);
      await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      for (let j = 0; j <= 16; j++) {
        await touch(
          j === 0 ? 'touchStart' : 'touchMove',
          box.x + box.width * (0.1 + 0.05 * j),
          box.y + box.height * (0.1 + i * 0.2 + 0.05 * Math.sin(j * 0.5)),
        );
      }
      await page.waitForTimeout(150);
      await touch('touchEnd');
      await page.waitForTimeout(400);
      expect(await paintedRows()).toEqual([0, 1, 2, 3, 4].map((n) => n <= i));
    }

    await paper.screenshot({ path: info.outputPath('strokes.png') });
    for (let n = 4; n >= 0; n--) {
      await tap('撤销');
      await expect.poll(paintedRows).toEqual([0, 1, 2, 3, 4].map((index) => index < n));
    }
    await session.detach();
    expect(fixture.state.saveRequests).toBe(0);
  });
