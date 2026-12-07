import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { scrollRegion } from './gomoku-fixture';

const board = (surface: Page | Locator) => surface.getByRole('group', { name: '中国象棋棋盘' });
const square = (surface: Page | Locator, index: number) =>
  board(surface).locator(`[data-square="${index}"]`);
const launcher = (page: Page) =>
  page.getByRole('button', { name: '独立窗口打开中国象棋', exact: true });

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390])
      test.describe(`${skin.id} ${mode} ${width}`, () => {
        const mobile = width < 760;
        test.use({ hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block' });
        test.setTimeout(60_000);

        test('中国象棋目录、整页、双人走棋及小窗', async ({ page }, info) => {
          const height = mobile ? 720 : 850;
          await page.setViewportSize({ width, height });
          await page.addInitScript(
            ({ skinId, mode }) => {
              localStorage.setItem('fish-island:skin', skinId);
              localStorage.setItem('fish-island:color-mode', mode);
            },
            { skinId: skin.id, mode },
          );
          await page.route('https://**/*', (route) => route.abort());
          await page.goto('/discover/games');
          const html = page.locator('html');
          await expect(html).toHaveAttribute('data-skin', skin.id);
          await expect(html).toHaveAttribute('data-color-mode', mode);
          const activate = (element: Locator) => (mobile ? element.tap() : element.click());
          const card = page.getByRole('button', { name: '打开中国象棋', exact: true });
          await expect(card).toBeVisible();
          await activate(launcher(page));
          const window = page.getByRole('dialog', { name: '中国象棋' });
          await expect(window.getByRole('button', { name: '开始对弈' })).toBeVisible();
          await activate(window.getByRole('button', { name: '关闭游戏窗口' }));
          if (!mobile) await expect(launcher(page)).toBeFocused();
          await activate(card);
          await expect(page).toHaveURL('/game/chineseChess');
          await expect(page.getByRole('link', { name: '返回游戏' })).toBeVisible();
          const opponent = page.getByRole('combobox', { name: '对手' });
          await opponent.focus();
          await page.keyboard.press('Space');
          await expect(page.getByRole('option', { name: '人机对弈' })).toHaveAttribute(
            'aria-selected',
            'true',
          );
          await page.keyboard.press('Escape');
          await expect(opponent).toBeFocused();
          await activate(opponent);
          await activate(page.getByRole('option', { name: '双人同屏' }));
          await activate(page.getByRole('button', { name: '开始对弈' }));
          await expect(page.getByText('落子后显示棋谱')).toBeVisible();
          await expect(page.getByRole('button', { name: '悔棋' })).toBeDisabled();
          if (mobile) {
            await square(page, 54).tap();
            await expect(square(page, 54)).toHaveAttribute('aria-pressed', 'true');
            await square(page, 45).tap();
          } else {
            await square(page, 54).focus();
            await page.keyboard.press('Enter');
            await page.keyboard.press('ArrowUp');
            await expect(square(page, 45)).toBeFocused();
            await page.keyboard.press('Space');
          }
          await expect(square(page, 45)).toHaveAccessibleName(/红方兵/);
          await expect(page.getByRole('status').filter({ hasText: '黑方走棋' })).toBeVisible();
          await expect(
            page.getByRole('region', { name: '棋谱' }).getByRole('listitem'),
          ).toHaveCount(1);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
          const bounds = (await board(page).boundingBox())!;
          expect(bounds.width).toBeGreaterThan(mobile ? 270 : 320);
          expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
          if (skin.id === 'wechat')
            await board(page).screenshot({ path: info.outputPath('board.png') });
          await activate(launcher(page));
          await expect(square(window, 45)).toHaveAccessibleName(/红方兵/);
          const viewport = window.locator('[data-radix-scroll-area-viewport]').first();
          expect(await viewport.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(
            true,
          );
          await activate(window.getByRole('button', { name: '收起游戏窗口' }));
          await activate(page.getByRole('button', { name: '继续中国象棋' }));
          await expect(square(window, 45)).toHaveAccessibleName(/红方兵/);
          await activate(window.getByRole('button', { name: '关闭游戏窗口' }));
          await expect(square(page, 45)).toHaveAccessibleName(/红方兵/);
          await page.reload();
          await expect(square(page, 45)).toHaveAccessibleName(/红方兵/);
          await activate(page.getByRole('button', { name: '悔棋' }));
          await expect(square(page, 54)).toHaveAccessibleName(/红方兵/);
          await activate(page.getByRole('button', { name: '新棋局' }));
          const setup = page.getByRole('dialog', { name: '新棋局' });
          await expect(setup.getByRole('combobox', { name: '玩法' })).toBeVisible();
          if (mobile) await setup.getByRole('button', { name: '关闭新棋局' }).tap();
          else await page.keyboard.press('Escape');
          await expect(setup).toBeHidden();
          if (!mobile) await expect(page.getByRole('button', { name: '新棋局' })).toBeFocused();
          await page.evaluate(() => localStorage.setItem('fish-island:xiangqi', '{broken'));
          await page.reload();
          await expect(page.getByRole('alert')).toContainText('无法读取本机棋局');
          await expect(page.getByRole('button', { name: '开始对弈' })).toBeVisible();
        });
      });

for (const width of [1440, 375, 390])
  test.describe(`象棋小窗棋谱 ${width}px`, () => {
    const mobile = width < 760;
    test.use({ hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block' });
    test('滚动后收起和继续保留位置', async ({ page }) => {
      await page.setViewportSize({ width, height: 740 });
      await page.addInitScript(() => {
        localStorage.setItem('fish-island:color-mode', 'dark');
        const moves = Array.from({ length: 10 }).flatMap(() => [
          { from: 82, to: 63 },
          { from: 1, to: 18 },
          { from: 63, to: 82 },
          { from: 18, to: 1 },
        ]);
        localStorage.setItem(
          'fish-island:xiangqi',
          JSON.stringify({
            version: 1,
            mode: 'local',
            variant: 'normal',
            side: 'red',
            concealed: {},
            moves,
          }),
        );
      });
      await page.route('https://**/*', (route) => route.abort());
      await page.goto('/game/chineseChess');
      await launcher(page).click();
      const window = page.getByRole('dialog', { name: '中国象棋' });
      const viewport = window.getByRole('region', { name: '中国象棋内容' });
      await expect(window.getByRole('listitem')).toHaveCount(40);
      if (!mobile) {
        await window.getByRole('button', { name: '最大化游戏窗口' }).click();
        await window.getByRole('button', { name: '还原游戏窗口' }).click();
      }
      const scrollbar = window.locator('[data-orientation="vertical"]').first();
      expect(
        await viewport.evaluate((node) => parseFloat(getComputedStyle(node).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      await scrollRegion(page, viewport, width);
      await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
      if (mobile) {
        await expect(scrollbar).toBeHidden();
      } else {
        await viewport.focus();
        await expect(scrollbar).toHaveCSS('opacity', '1');
      }
      const offset = await viewport.evaluate((node) => node.scrollTop);
      await window.getByRole('button', { name: '收起游戏窗口' }).click();
      await page.getByRole('button', { name: '继续中国象棋' }).click();
      await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBe(offset);
      const oldest = window.getByRole('listitem').last();
      await oldest.scrollIntoViewIfNeeded();
      await expect(oldest).toBeInViewport();
      await square(window, 0).focus();
      await expect(square(window, 0)).toBeInViewport();
      expect(await viewport.evaluate((node) => node.scrollWidth <= node.clientWidth + 1)).toBe(
        true,
      );
    });
  });
