import { expect, test } from '@playwright/test';
import { drawFixture, assertDrawLayout, expectSavedImage } from './draw-fixture';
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
  expect(box.width).toBeGreaterThan(1000);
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
    const fraction = 0.01 + index * 0.245;
    const x = bounds.x + bounds.width * fraction;
    const y = bounds.y + bounds.height * 0.5;
    await page.mouse.click(x, y);
    expect(
      await canvas.evaluate(
        (e: HTMLCanvasElement, ratio) =>
          e
            .getContext('2d')!
            .getImageData(Math.floor(e.width * ratio) - 6, Math.floor(e.height / 2) - 6, 12, 12)
            .data.some((c, j) => j % 4 === 3 && c > 0),
        fraction,
      ),
    ).toBe(true);
  }
  const dots = await snapshot();
  expect(dots !== blank).toBe(true);
  const original = await canvas.evaluateHandle((e: HTMLCanvasElement) =>
    e.getContext('2d')!.getImageData(0, 0, e.width, e.height),
  );
  const ratio = await canvas.evaluate((e: HTMLCanvasElement) => e.width / e.height);
  expect(ratio).toBeCloseTo(box.width / box.height, 2);
  await page.screenshot({ path: info.outputPath('edges.png') });
  await page.setViewportSize({ width: 1366, height: 768 });
  await assertDrawLayout(page, 1366);
  await page.setViewportSize({ width: 375, height: 800 });
  await assertDrawLayout(page, 375);
  expect((await snapshot()) === dots).toBe(true);
  await canvas.click({ position: { x: 7, y: 7 } });
  expect((await snapshot()) === dots).toBe(false);
  await page.getByRole('button', { name: '撤销' }).click();
  // Edge 重新分配画纸后可能使用不同的 PNG 编码，逐像素检查撤销。
  expect(
    await canvas.evaluate((e: HTMLCanvasElement, before) => {
      if (e.width !== before.width || e.height !== before.height) return false;
      const restored = e.getContext('2d')!.getImageData(0, 0, e.width, e.height);
      return restored.data.every((value, index) => value === before.data[index]);
    }, original),
  ).toBe(true);
  await original.dispose();
  await page.setViewportSize({ width: 1810, height: 909 });
  await assertDrawLayout(page, 1810);
  await page.getByRole('button', { name: '保存', exact: true }).click();
  await expect(page.getByText('画作已保存', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: '下一轮', exact: true }).click();
  await expect(page.getByText('画家正在创作，保存后就能看到画作')).toBeVisible();
  await page.getByRole('heading', { name: '合成画家的画室' }).scrollIntoViewIfNeeded();
  await assertDrawLayout(page, 1810);
  const saved = fixture.state.saves[0]!;
  fixture.state.room.drawData = saved;
  fixture.refresh();
  await expectSavedImage(page, saved);
  await page.screenshot({ path: info.outputPath('wide.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await expectSavedImage(page, saved);
  await assertDrawLayout(page, 390);
});
