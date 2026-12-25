import { expect, test } from '@playwright/test';
import { drawFixture, assertDrawLayout } from './draw-fixture';
import { closeUndercoverFixture } from './undercover-fixture';

test.afterEach(async ({ page }) => {
  await closeUndercoverFixture(page);
});

test('宽屏画纸铺满、笔尖定位、缩放保留与减少动态效果', async ({ page }, info) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1879, height: 919 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const fixture = await drawFixture(page);
  fixture.releaseFirstLoad();
  fixture.state.empty = false;
  fixture.state.delay = 0;
  await page.goto('/game/draw/synthetic-draw');
  await page.getByRole('button', { name: '开始游戏', exact: true }).click();
  const canvas = page.locator('canvas[aria-label]');
  await expect(canvas).toHaveAccessibleName('绘画画布，使用触屏或鼠标绘制');
  const size = page.getByRole('slider', { name: '笔触粗细' });
  await size.press('End');
  await expect(size).toHaveValue('20');
  await canvas.scrollIntoViewIfNeeded();
  const box = (await canvas.boundingBox())!;
  expect(box.width).toBeGreaterThan(720);
  await expect(page.getByRole('button', { name: '保存', exact: true })).toBeInViewport({
    ratio: 1,
  });
  await assertDrawLayout(page, 1879);
  const paper = page.getByRole('region', { name: '绘画区' });
  expect(
    await paper.evaluate(
      (element) =>
        element.getAnimations({ subtree: true }).filter((a) => a instanceof CSSAnimation).length,
    ),
  ).toBe(0);
  const snapshot = () => canvas.evaluate((c: HTMLCanvasElement) => c.toDataURL());
  const blank = await snapshot();
  for (const [index, name] of ['圆笔', '毛笔', '马克笔', '喷枪', '彩虹笔'].entries()) {
    await page.getByRole('button', { name, exact: true }).click();
    await canvas.scrollIntoViewIfNeeded();
    const bounds = (await canvas.boundingBox())!;
    const x = bounds.x + bounds.width * (0.1 + index * 0.2);
    const y = bounds.y + bounds.height * 0.5;
    await page.mouse.click(x, y);
    expect(
      await canvas.evaluate(
        (e: HTMLCanvasElement, i) =>
          e
            .getContext('2d')!
            .getImageData(90 + i * 180 - 50, 250, 100, 100)
            .data.some((c, j) => j % 4 === 3 && c > 0),
        index,
      ),
    ).toBe(true);
  }
  const dots = await snapshot();
  expect(dots !== blank).toBe(true);
  await page.setViewportSize({ width: 375, height: 800 });
  await assertDrawLayout(page, 375);
  expect((await snapshot()) === dots).toBe(true);
  await page.setViewportSize({ width: 1879, height: 919 });
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByText('画作已保存', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '下一轮', exact: true }).click();
  await expect(page.getByText('画家正在创作，保存后就能看到画作')).toBeVisible();
  await page.getByRole('heading', { name: '合成画家的画室' }).scrollIntoViewIfNeeded();
  await assertDrawLayout(page, 1879);
  await page.screenshot({ path: info.outputPath('wide.png') });
  expect((await canvas.boundingBox())!.width).toBeGreaterThan(box.width);
});
