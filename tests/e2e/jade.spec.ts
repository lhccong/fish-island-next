import { test, expect, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 90000 });
const key = 'fish-island:jade:v2';

async function fit(game: Locator) {
  await expect(game).toBeVisible();
  expect(
    await game.evaluate((root) =>
      [root, ...root.querySelectorAll('button,canvas,div,p,section')]
        .filter((node) => {
          if (!node.getClientRects().length) return false;
          const box = node.getBoundingClientRect();
          return (
            box.left < -1 ||
            box.right > innerWidth + 1 ||
            node.scrollWidth > node.clientWidth + 1 ||
            (node.tagName === 'BUTTON' && box.height < (innerWidth <= 760 ? 44 : 32))
          );
        })
        .map((n) => n.className),
    ),
  ).toEqual([]);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 赌石工作台', async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const act = (el: Locator) => (mobile ? el.tap() : el.click());
      const btn = (name: string) => page.getByRole('button', { name, exact: true });
      const game = page.getByRole('region', { name: '一刀暴富', exact: true });
      const board = game.getByRole('application');
      const launch = btn('独立窗口打开一刀暴富');
      const alert = game.getByRole('alert');
      const read = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const get = Storage.prototype.getItem,
            set = Storage.prototype.setItem;
          let failRead = !localStorage.getItem(key),
            failWrite = failRead;
          Storage.prototype.getItem = function (name) {
            if (name === key && failRead) {
              failRead = false;
              throw new Error('storage blocked');
            }
            return get.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (name === key && failWrite) {
              failWrite = false;
              throw new Error('storage full');
            }
            set.call(this, name, value);
          };
        },
        { skin: skin.id, mode, key },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        (url) => /\/JadePage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const card = btn('打开一刀暴富');
      await expect(card.locator('[aria-hidden]').first()).toHaveCSS('background-image', /jade.svg/);
      if (!mobile) await card.hover();
      await act(launch);
      await expect(alert).toContainText('读取失败');
      await fit(game);
      await act(btn('新开一局'));
      await page.keyboard.press('Escape');
      await expect(btn('新开一局')).toBeFocused();
      await act(btn('重试'));
      await expect(game).toContainText('还没有成交');
      await fit(game);
      if (!mobile) {
        await act(btn('最大化游戏窗口'));
        await fit(game);
        await act(btn('还原游戏窗口'));
      }
      const size = page.viewportSize()!;
      await page.setViewportSize({ ...size, height: 430 });
      const area = page.getByRole('region', { name: '一刀暴富内容' });
      const bar = area.locator('..').locator('[data-orientation=vertical]');
      // The shell applies visualViewport changes on the next frame.
      await expect
        .poll(() => area.evaluate((el) => el.getBoundingClientRect().bottom))
        .toBeLessThanOrEqual(431);
      const box = (await area.boundingBox())!;
      const x = box.x + box.width - 14,
        y = box.y + box.height * 0.75;
      expect(
        await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      if (mobile) {
        await expect(bar).toHaveCSS('visibility', 'hidden');
        await swipe(page, x, y, 0, -110);
      } else {
        await page.mouse.move(x, y);
        await expect(bar).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 100);
      }
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      const last = game.getByRole('button').last();
      await last.focus();
      await expect(last).toBeInViewport();
      await area.evaluate((el) => (el.scrollTop = el.scrollHeight));
      const scroll = await area.evaluate((el) => el.scrollTop);
      await act(btn('收起游戏窗口'));
      await act(btn('继续一刀暴富'));
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBe(scroll);
      await board.focus();
      await expect(board).toBeInViewport();
      await page.setViewportSize(size);
      await act(btn('换一批'));
      await expect(alert).toContainText('未能保存');
      await act(btn('重试'));
      await expect(alert).toHaveCount(0);
      const yellow = game.getByRole('button', { name: /黄沙皮/ });
      if (!mobile) await yellow.hover();
      await act(yellow);
      await expect(yellow).toHaveAttribute('aria-pressed', 'true');
      await act(btn('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await act(card);
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开一刀暴富' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(yellow).toHaveAttribute('aria-pressed', 'true');
      await fit(game);

      const progress = game.getByRole('progressbar');
      const slider = game.getByRole('slider', { name: '磨头大小' });
      async function drag(row: number, from = 0.06, to = 0.94) {
        await board.scrollIntoViewIfNeeded();
        const rect = (await board.boundingBox())!;
        const x = rect.x + rect.width * from,
          y = rect.y + rect.height * row;
        const dx = rect.width * (to - from);
        if (mobile) await swipe(page, x, y, dx, 0);
        else {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(x + dx, y, { steps: 4 });
          await page.mouse.up();
        }
      }
      await expect(btn('磨石')).toBeDisabled();
      await expect(game.getByRole('button', { name: /切线|转动/ })).toHaveCount(0);
      await drag(0.5, 0.45, 0.55);
      const buy = btn('买入原石');
      if (!mobile) await buy.hover();
      await act(buy);
      await expect(game).toContainText('97,200');
      await expect(btn('磨石')).toHaveAttribute('aria-pressed', 'true');
      await expect(progress).toHaveAttribute('aria-valuenow', '100');
      const estimate = game.getByText(/^估值/);
      const before = await estimate.innerText();
      if (mobile) await drag(0.5, 0.4, 0.6);
      else {
        await board.press('Space');
        await board.press('Shift+ArrowRight');
      }
      await expect(progress).not.toHaveAttribute('aria-valuenow', '100');
      await expect(estimate).not.toHaveText(before);
      const partial = await read();
      await act(btn('打灯'));
      await drag(0.5, 0.2, 0.7);
      expect(await read()).toEqual(partial);
      await act(btn('磨石'));
      if (mobile) {
        await slider.scrollIntoViewIfNeeded();
        const rect = (await slider.boundingBox())!;
        await page.touchscreen.tap(rect.x + rect.width - 3, rect.y + rect.height / 2);
      } else await slider.press('End');
      await expect(slider).toHaveValue('24');
      await fit(game);
      await drag(0.5);
      await expect(game).toContainText('商人报价');
      await expect(progress).toHaveAttribute('aria-valuenow', '80');
      await fit(game);
      const saved = await read();
      await act(launch);
      await expect(btn('接受报价')).toBeVisible();
      await fit(game);
      await page.keyboard.press('Escape');
      await act(btn('继续一刀暴富'));
      await act(btn('关闭游戏窗口'));
      await page.reload();
      await expect(game).toContainText('商人报价', { timeout: 15000 });
      expect(await read()).toEqual(saved);
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        await act(btn('切换主题'));
        const dialog = page.getByRole('dialog', { name: '主题模式' });
        await act(dialog.getByRole('button', { name: 'WPS 表格' }));
        await act(dialog.getByRole('button', { name: '暗夜模式' }));
        await act(dialog.getByRole('button', { name: '关闭', exact: true }));
        expect(await read()).toEqual(saved);
      }

      for (const step of [60, 40, 0]) {
        await act(btn('继续磨'));
        await expect(slider).toHaveValue('24');
        for (const row of [0.5, 0.27, 0.73, 0.14, 0.86]) {
          if (!(await board.count())) break;
          await drag(row);
        }
        await expect(progress).toHaveAttribute('aria-valuenow', String(step));
        if (step > 0) await expect(game).toContainText('商人报价');
      }
      await expect(game).toContainText('玉料估值');
      await fit(game);
      await act(btn('出售玉料'));
      await expect(game).toContainText('磨完卖出');
      await act(btn('买入原石'));
      await drag(0.5);
      await act(btn('接受报价'));
      await expect(game).toContainText('磨完可卖');
      await fit(game);
      const ledger = game.getByRole('region', { name: '最近成交' });
      const history = (await ledger.boundingBox())!;
      const surface = (await board.boundingBox())!;
      if (mobile) {
        expect(history.y).toBeGreaterThan(surface.y + surface.height);
      } else {
        expect(history.x).toBeGreaterThan(surface.x + surface.width);
      }
      await act(page.getByRole('link', { name: '返回游戏' }));
      await act(page.getByRole('button', { name: /一刀暴富.*再玩一次/ }));
      await expect(game).toContainText('磨完可卖');
    });
  }
