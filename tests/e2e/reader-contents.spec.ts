import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { scrollChapter } from './reader-scroll-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: chapter directory follows the current chapter`, async ({
      page,
      hasTouch,
    }, testInfo) => {
      const activate = (target: Locator) => (hasTouch ? target.tap() : target.click());
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skin: skin.id, mode },
      );
      await page.route('**/api/**', (route) => route.abort());
      await page.goto('/reader');
      await activate(page.getByRole('button', { name: '添加第一本书' }));
      const text = Array.from(
        { length: 100 },
        (_, i) => `第${i + 1}章 ${i % 3 ? '航行' : '海上升起一轮明月'.repeat(4)}\n正文${i + 1}`,
      ).join('\n');
      await page.locator('input[type="file"]').setInputFiles({
        name: '远航.txt',
        mimeType: 'text/plain',
        buffer: Buffer.from(text),
      });
      const shelf = page.getByRole('button', { name: '《远航》目录' });
      const open = page.getByRole('button', { name: '章节目录' });
      const dialog = page.getByRole('dialog', { name: '《远航》目录' });
      const list = dialog.getByRole('region', { name: '章节目录' });
      const filter = dialog.getByRole('textbox', { name: '筛选章节' });
      const current = list.locator('[aria-current="true"]');
      const expectCentered = async () => {
        await expect(current).toContainText('第70章');
        await expect(current).toBeInViewport({ ratio: 1 });
        const row = (await current.boundingBox())!;
        const area = (await list.boundingBox())!;
        expect(Math.abs(row.y + row.height / 2 - area.y - area.height / 2)).toBeLessThan(2);
      };
      await activate(shelf);
      await expect(list.getByRole('button')).toHaveCount(100);
      await expect(current).toBeInViewport({ ratio: 1 });
      await list.press('Tab');
      await expect(current).toBeFocused();
      await expect(list).toHaveCSS('padding-right', hasTouch ? '20px' : '24px');
      await expect(list).toHaveCSS('padding-left', '4px');
      await expect(list).toHaveCSS('padding-top', '4px');
      await filter.fill('第70章');
      await activate(list.getByRole('button', { name: /^第70章/ }));
      await expect(page.getByText('正文70', { exact: true })).toBeVisible();
      await activate(open);
      await expectCentered();
      const rail = dialog.locator('[data-orientation="vertical"][data-state="visible"]');
      if (!hasTouch) await current.hover();
      await expect(rail).toHaveCSS('visibility', hasTouch ? 'hidden' : 'visible');
      if (!hasTouch) await expect(rail).toHaveCSS('opacity', '1');
      for (const region of [dialog, list]) {
        expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      }
      const start = await list.evaluate((element) => element.scrollTop);
      await scrollChapter(page, list, hasTouch);
      await expect.poll(() => list.evaluate((element) => element.scrollTop)).toBeGreaterThan(start);
      await page.keyboard.press('Escape');
      await expect(open).toBeFocused();
      await activate(open);
      await expectCentered();
      await activate(dialog.getByRole('button', { name: '倒序' }));
      await expectCentered();
      await filter.fill('不存在');
      await expect(list.getByText('没有匹配的章节')).toBeVisible();
      await filter.clear();
      await expectCentered();
      await activate(dialog.getByRole('button', { name: '关闭章节目录' }));
      await page.reload();
      await activate(shelf);
      await expect(list.getByRole('button')).toHaveCount(100);
      await expectCentered();
      await dialog.screenshot({ path: testInfo.outputPath('contents.png') });
      await filter.fill('第100章');
      await activate(list.getByRole('button', { name: /^第100章/ }));
      await expect(page.getByText('正文100', { exact: true })).toBeVisible();
      await activate(open);
      await expect(current).toContainText('第100章');
      await expect(current).toBeInViewport({ ratio: 1 });
      await current.focus();
      await page.keyboard.press('Tab');
      await expect(dialog.getByRole('button', { name: '关闭', exact: true })).toBeFocused();
      await page.keyboard.press('Shift+Tab');
      await expect(current).toBeFocused();
      await expect(current).toBeInViewport({ ratio: 1 });
    });
  }
