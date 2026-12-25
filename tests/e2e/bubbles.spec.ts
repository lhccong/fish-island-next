import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const key = 'fish-island:bubbles:v1';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const game = (page: Page) => page.getByRole('region', { name: '海底泡泡龙', exact: true });
const board = (page: Page) => game(page).getByRole('button', { name: /瞄准发射/ });

async function fit(page: Page) {
  await expect(game(page)).toBeVisible();
  const issues = await game(page).evaluate((root) =>
    [root, ...root.querySelectorAll('div,button,p,header')]
      .filter((el) => {
        const rect = el.getBoundingClientRect();
        return (
          rect.left < -1 ||
          rect.right > innerWidth + 1 ||
          el.scrollWidth > el.clientWidth + 1 ||
          (el.tagName === 'BUTTON' && rect.height < (innerWidth <= 760 ? 44 : 32))
        );
      })
      .map((el) => el.className),
  );
  expect(issues).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function scroll(page: Page, mobile: boolean, act: (el: Locator) => Promise<void>) {
  const size = page.viewportSize()!;
  await page.setViewportSize({ ...size, height: 390 });
  const region = page.getByRole('region', { name: '海底泡泡龙内容' });
  const bar = region.locator('..').locator('[data-orientation="vertical"]');
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  const box = (await region.boundingBox())!;
  const x = box.x + box.width - 15,
    y = box.y + box.height * 0.8;
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -100);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 100);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = button(page, '换球');
  await last.focus();
  await expect(last).toBeInViewport();
  await region.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const offset = await region.evaluate((el) => el.scrollTop);
  await act(button(page, '收起游戏窗口'));
  await act(button(page, '继续海底泡泡龙'));
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(offset);
  await board(page).focus();
  await expect(board(page)).toBeInViewport();
  await fit(page);
  await page.setViewportSize(size);
}

async function finish(page: Page, won: boolean) {
  await page.evaluate(
    ({ key, won }) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      save.current = 'rose';
      save.next = won ? 'rose' : 'blue';
      save.balls = won
        ? [
            { id: 4, color: 'rose' },
            { id: 5, color: 'rose' },
          ]
        : [
            { id: 0, color: 'rose' },
            ...Array.from({ length: 11 }, (_, r) => ({ id: r * 10 + 4, color: 'blue' })),
          ];
      localStorage.setItem(key, JSON.stringify(save));
    },
    { key, won },
  );
  await page.reload();
  await board(page).press('Space');
  await expect(game(page).getByRole('status')).toHaveText(won ? '本关清空！' : '泡泡触线了');
  await expect(button(page, '换球')).toBeDisabled();
  await fit(page);
}

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 海底泡泡龙整页和小窗', async ({ page }, info) => {
      test.setTimeout(90000);
      const mobile = info.project.name.startsWith('mobile');
      const act = (el: Locator) => (mobile ? el.tap() : el.click());
      const btn = (name: string) => button(page, name);
      const launch = btn('独立窗口打开海底泡泡龙');
      const field = board(page);
      const alert = game(page).getByRole('alert');
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem,
            get = Storage.prototype.getItem;
          let fail = !localStorage.getItem(key),
            unreadable = fail;
          Storage.prototype.getItem = function (name) {
            if (name === key && unreadable) {
              unreadable = false;
              throw new Error('read');
            }
            return get.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (name === key && fail) {
              fail = false;
              throw new Error('write');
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
        (url) => /\/BubblesPage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const card = btn('打开海底泡泡龙');
      await expect(card.locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /bubbles.svg/,
      );
      if (!mobile) await card.hover();
      await act(launch);
      await expect(alert).toContainText('读取失败');
      await fit(page);
      await act(btn('重试'));
      await expect(alert).toHaveCount(0);
      await expect(btn('重开')).toBeDisabled();
      await expect(field).toHaveAccessibleName(/红心/);
      if (!mobile) {
        await act(btn('最大化游戏窗口'));
        await fit(page);
        await act(btn('还原游戏窗口'));
      }
      await scroll(page, mobile, act);
      await act(btn('换球'));
      await expect(field).toHaveAccessibleName(/金星/);
      await expect(alert).toContainText('未能保存');
      await fit(page);
      await act(btn('重试'));
      await expect(alert).toHaveCount(0);
      await field.press('ArrowDown');
      await expect(field).toHaveAccessibleName(/红心/);
      await field.scrollIntoViewIfNeeded();
      const box = (await field.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      if (mobile) await swipe(page, x - 35, y, 35, 0);
      else {
        await page.mouse.move(x - 35, y);
        await page.mouse.down();
        await page.mouse.move(x, y, { steps: 4 });
        await page.mouse.up();
      }
      await expect(game(page).getByText('90 分', { exact: true })).toBeVisible();
      await expect(field).toBeEnabled();
      await act(btn('收起游戏窗口'));
      await act(btn('继续海底泡泡龙'));
      await expect(game(page)).toContainText('90 分');
      await act(btn('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await act(card);
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开海底泡泡龙' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(game(page)).toContainText('90 分');
      await fit(page);
      await field.press('ArrowRight');
      await expect(field).toHaveAccessibleName(/向右3度/);
      await expect(field).toHaveCSS('outline-width', '3px');
      await field.press('Space');
      await expect
        .poll(() => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!).shots, key))
        .toBe(2);
      await act(btn('重开'));
      await page.keyboard.press('Escape');
      await expect(btn('重开')).toBeFocused();
      await act(btn('重开'));
      await act(btn('重新开始'));
      await expect(game(page)).toContainText('最高 120');
      await expect(btn('重开')).toBeDisabled();
      await act(launch);
      await act(field);
      await page.keyboard.press('Escape');
      await act(btn('继续海底泡泡龙'));
      await act(btn('关闭游戏窗口'));
      await page.reload();
      await expect(game(page)).toContainText('90 分');
      await fit(page);
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        await act(btn('切换主题'));
        const dialog = page.getByRole('dialog', { name: '主题模式' });
        await dialog.getByRole('button', { name: 'WPS 表格' }).click();
        await dialog.getByRole('button', { name: '暗夜模式' }).click();
        await dialog.getByRole('button', { name: '关闭', exact: true }).click();
        await expect(game(page)).toContainText('90 分');
        await fit(page);
      }
      await act(page.getByRole('link', { name: '返回游戏' }));
      await act(page.getByRole('button', { name: /海底泡泡龙.*再玩一次/ }));
      await expect(game(page)).toContainText('90 分');
      await finish(page, true);
      await act(btn('下一关'));
      await expect(game(page)).toContainText('第 2 / 5 关');
      await finish(page, false);
      await act(btn('再试一次'));
      await expect(btn('重开')).toBeDisabled();
      await expect(field).toBeEnabled();
    });
  }
