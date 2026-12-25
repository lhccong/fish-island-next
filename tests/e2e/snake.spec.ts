import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const key = 'fish-island:snake:v1';
const game = (page: Page) => page.getByRole('region', { name: '贪吃蛇', exact: true });
const board = (page: Page) => game(page).getByRole('img', { name: /贪吃蛇棋盘/ });

async function fit(page: Page) {
  await expect(board(page)).toBeVisible();
  expect(
    await game(page).evaluate((root) => {
      const elements = [root, ...root.querySelectorAll('div,header,button,p,svg[role="img"]')];
      return (
        document.documentElement.scrollWidth <= innerWidth &&
        elements.every((el) => {
          const box = el.getBoundingClientRect();
          return (
            box.left >= -1 &&
            box.right <= innerWidth + 1 &&
            el.scrollWidth <= el.clientWidth + 1 &&
            (!el.matches('button[aria-label]') || Math.min(box.width, box.height) >= 44)
          );
        })
      );
    }),
  ).toBe(true);
}

async function scrollWindow(page: Page, mobile: boolean, activate: (el: Locator) => Promise<void>) {
  const viewport = page.viewportSize()!;
  const region = page.getByRole('region', { name: '贪吃蛇内容' });
  await page.setViewportSize({ ...viewport, height: 350 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const rect = (await region.boundingBox())!;
  const x = rect.x + rect.width - 15,
    y = rect.y + rect.height * 0.8;
  const rail = region.locator('..').locator('[data-orientation="vertical"]');
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  if (mobile) {
    await expect(rail).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -100);
  } else {
    await page.mouse.move(x, y);
    await expect(rail).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 90);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = game(page).getByRole('button', { name: '向右' });
  await last.focus();
  await expect(last).toBeInViewport();
  const offset = await region.evaluate((el) => el.scrollTop);
  await activate(page.getByRole('button', { name: '收起游戏窗口' }));
  await activate(page.getByRole('button', { name: '继续贪吃蛇' }));
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(offset);
  await board(page).focus();
  await expect(board(page)).toBeInViewport();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize(viewport);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 贪吃蛇整页与小窗', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const activate = (el: Locator) => (mobile ? el.tap() : el.click());
      const btn = (name: string) => page.getByRole('button', { name, exact: true });
      const launch = btn('独立窗口打开贪吃蛇');
      const score = game(page).locator('strong');
      const alert = game(page).getByRole('alert');
      await page.clock.install();
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const get = Storage.prototype.getItem,
            set = Storage.prototype.setItem;
          let readFail = !localStorage.getItem(key),
            writeFail = readFail;
          Storage.prototype.getItem = function (k) {
            if (k === key && readFail) {
              readFail = false;
              throw new Error('read');
            }
            return get.call(this, k);
          };
          Storage.prototype.setItem = function (k, v) {
            if (k === key && writeFail) {
              writeFail = false;
              throw new Error('write');
            }
            set.call(this, k, v);
          };
        },
        { skin: skin.id, mode, key },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      await page.route('**/sw.js', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        (url) => /\/SnakePage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (r) => {
          await gate.promise;
          await r.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(btn('打开贪吃蛇').locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /snake.svg/,
      );
      await activate(launch);
      await expect(alert).toContainText('读取失败');
      await fit(page);
      await activate(btn('重试'));
      await expect(alert).toHaveCount(0);
      await expect(score).toHaveText('0');
      if (!mobile) {
        await activate(btn('最大化游戏窗口'));
        await fit(page);
        await activate(btn('还原游戏窗口'));
      }
      await scrollWindow(page, mobile, activate);
      await activate(btn('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await activate(btn('打开贪吃蛇'));
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开贪吃蛇' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await fit(page);
      expect((await btn('开始游戏').boundingBox())!.height).toBe(mobile ? 44 : 32);
      await page.clock.pauseAt(new Date(Date.now() + 3000));
      if (!mobile) await btn('开始游戏').hover();
      await activate(btn('开始游戏'));
      await page.clock.runFor(1180);
      await expect(score).toHaveText('10');
      await expect(alert).toContainText('未能保存');
      await fit(page);
      await activate(btn('重试'));
      await expect(alert).toHaveCount(0);
      if (mobile) {
        const box = (await board(page).boundingBox())!;
        await swipe(page, box.x + box.width / 2, box.y + box.height / 2, 0, -70);
      } else {
        await board(page).press('w');
      }
      await page.clock.runFor(230);
      await expect(board(page)).toHaveAccessibleName(/蛇头在第8行第12列/);
      await activate(btn('向左'));
      await page.clock.runFor(230);
      await expect(board(page)).toHaveAccessibleName(/蛇头在第8行第11列/);
      if (mobile) await activate(btn('暂停'));
      else await page.keyboard.press('Space');
      await expect(btn('继续游戏')).toBeVisible();
      const saved = await board(page).getAttribute('aria-label');
      await page.clock.resume();
      await activate(launch);
      await expect(board(page)).toHaveAttribute('aria-label', saved!);
      await activate(btn('继续游戏'));
      await page.keyboard.press('Escape');
      await activate(btn('继续贪吃蛇'));
      await expect(btn('继续游戏')).toBeVisible();
      const paused = await board(page).getAttribute('aria-label');
      await page.clock.runFor(3000);
      await expect(board(page)).toHaveAttribute('aria-label', paused!);
      await activate(btn('关闭游戏窗口'));
      await expect(board(page)).toHaveAttribute('aria-label', paused!);
      await page.reload();
      await expect(board(page)).toHaveAttribute('aria-label', paused!);
      await expect(btn('继续游戏')).toBeVisible();
      await board(page).press('ArrowUp');
      await page.clock.runFor(3000);
      await expect(game(page).getByRole('status')).toHaveText('撞墙了');
      await expect(btn('向上')).toBeDisabled();
      await fit(page);
      const best = await game(page).locator('b').innerText();
      await activate(btn('再来一局'));
      await activate(btn('暂停'));
      await expect(score).toHaveText('0');
      await expect(game(page).locator('b')).toHaveText(best);
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        const before = await board(page).getAttribute('aria-label');
        await activate(btn('切换主题'));
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker.getByRole('button', { name: 'WPS 表格' }).click();
        await picker.getByRole('button', { name: '暗夜模式' }).click();
        await picker.getByRole('button', { name: '关闭', exact: true }).click();
        await expect(board(page)).toHaveAttribute('aria-label', before!);
        await fit(page);
      }
      await activate(page.getByRole('link', { name: '返回游戏' }));
      await activate(page.getByRole('button', { name: /贪吃蛇.*再玩一次/ }));
      await expect(btn('继续游戏')).toBeVisible();
      await page.evaluate((key) => {
        const body = Array.from({ length: 289 }, (_, i) =>
          Math.floor(i / 17) % 2 ? i + 16 - 2 * (i % 17) : i,
        ).slice(1);
        localStorage.setItem(key, JSON.stringify({ body, phase: 'paused', apple: 0, best: 2810 }));
      }, key);
      await page.reload();
      await activate(btn('继续游戏'));
      await expect(game(page).getByRole('status')).toHaveText('满盘通关！');
      await expect(score).toHaveText('2820');
      await fit(page);
    });
  }
