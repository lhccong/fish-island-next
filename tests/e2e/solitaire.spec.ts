import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const game = '摸鱼纸牌';
const key = 'fish-island:solitaire';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const table = (page: Page) => page.getByRole('region', { name: game, exact: true });
const pile = (page: Page, n: number) =>
  table(page).getByRole('group', { name: `第 ${n} 列`, exact: true });

async function fit(page: Page) {
  const region = table(page);
  await expect(region).toBeVisible();
  expect(
    await region.evaluate(
      (el) =>
        document.documentElement.scrollWidth <= innerWidth &&
        [el, ...el.querySelectorAll('button,[role="group"]')].every((node) => {
          const rect = node.getBoundingClientRect();
          return (
            rect.left >= 0 &&
            rect.right <= innerWidth &&
            node.scrollWidth <= node.clientWidth + 1 &&
            (!node.hasAttribute('data-kind') || (rect.width >= 44 && rect.height >= 44))
          );
        }),
    ),
  ).toBe(true);
}

async function scrollWindow(page: Page, mobile: boolean) {
  const viewport = page.getByRole('region', { name: game + '内容' });
  // The floating window follows VisualViewport on the next animation frame.
  await expect
    .poll(() =>
      viewport.evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <= innerHeight + 1 && el.scrollHeight > el.clientHeight,
      ),
    )
    .toBe(true);
  const track = viewport.locator('..').locator('[data-orientation="vertical"]');
  const box = (await viewport.boundingBox())!;
  const x = box.x + box.width - 15;
  const y = box.y + box.height * 0.75;
  expect(
    await viewport.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  if (mobile) {
    await expect(track).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -120);
  } else {
    await page.mouse.move(x, y);
    await expect(track).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 125);
  }
  await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = pile(page, 10).getByRole('button').last();
  await last.focus();
  await expect(last).toBeInViewport();
  await expect(last).toBeFocused();
  await viewport.evaluate((el) => el.scrollTo(0, el.scrollHeight));
  const offset = await viewport.evaluate((el) => el.scrollTop);
  await button(page, '收起游戏窗口').click();
  await button(page, '继续' + game).click();
  await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBe(offset);
  await button(page, '新局').focus();
  await expect(button(page, '新局')).toBeInViewport();
  expect(await viewport.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`摸鱼纸牌 ${skin.id} ${mode}`, async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const width = mobile ? page.viewportSize()!.width : 1440;
      const height = mobile ? 812 : 900;
      await page.setViewportSize({ width, height });
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          let fail = localStorage.getItem(key) === null;
          Storage.prototype.setItem = function (name, value) {
            if (name === key && fail) {
              fail = false;
              throw Error('test storage failure');
            }
            set.call(this, name, value);
          };
        },
        { skin: skin.id, mode, key },
      );
      await page.route('**/api/**', (route) => route.abort());
      await page.route('https://**/*', (route) => route.abort());
      await page.route('**/sw.js', (route) => route.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        (url) =>
          /\/(?:src\/app\/pages\/SolitairePage\.tsx|assets\/SolitairePage-[\w-]+\.js)$/.test(
            url.pathname,
          ),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const launch = '独立窗口打开' + game;
      const open = '打开' + game;
      const dialog = page.getByRole('dialog', { name: game });
      const deal = button(page, '发牌，剩余 5 轮');
      const undo = button(page, '撤销');
      await expect(button(page, open)).toBeVisible();
      await act(launch);
      await expect(table(page).getByRole('alert')).toContainText('本机保存失败');
      await fit(page);
      await act('重试');
      await expect(table(page).getByRole('alert')).toHaveCount(0);
      await expect(undo).toBeDisabled();
      await expect(table(page).locator('[data-kind]')).toHaveCount(10);
      expect((await deal.boundingBox())!.height).toBe(mobile ? 44 : 32);
      if (!mobile) {
        await deal.hover();
        await act('最大化游戏窗口');
        await fit(page);
        await act('还原游戏窗口');
      }
      await tap(deal);
      await fit(page);
      await expect(table(page).locator('[data-kind]')).toHaveCount(20);
      await page.setViewportSize({ width, height: 420 });
      await scrollWindow(page, mobile);
      await page.setViewportSize({ width, height });
      await act('关闭游戏窗口');
      if (!mobile) await expect(button(page, launch)).toBeFocused();
      await tap(button(page, open));
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开摸鱼纸牌' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(table(page).getByText('1 步', { exact: true })).toBeVisible();
      await tap(undo);
      await expect(deal).toBeEnabled();
      await act('新局');
      const rules = page.getByRole('dialog', { name: '开新局' });
      await expect(rules).toBeVisible();
      await page.setViewportSize({ width, height: 320 });
      const body = rules.getByRole('region', { name: '摸鱼纸牌玩法' });
      await expect
        .poll(() =>
          body.evaluate((el) => el.scrollHeight > el.clientHeight && el.clientHeight > 40),
        )
        .toBe(true);
      expect(
        await body.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            parseFloat(getComputedStyle(el).paddingInlineEnd) >= (innerWidth <= 760 ? 20 : 24),
        ),
      ).toBe(true);
      const bar = body.locator('..').locator('[data-orientation="vertical"]');
      const rect = (await body.boundingBox())!;
      if (mobile) {
        await expect(bar).toHaveCSS('visibility', 'hidden');
        await swipe(page, rect.x + 48, rect.y + rect.height * 0.85, 0, -rect.height * 0.65);
      } else {
        await body.hover();
        await expect(bar).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 60);
      }
      await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await body.press('End');
      await expect
        .poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
        .toBeLessThan(2);
      await expect(rules.getByRole('button', { name: '四花色' })).toBeInViewport();
      await page.setViewportSize({ width, height });
      await page.keyboard.press('Escape');
      await expect(button(page, '新局')).toBeFocused();
      await act('新局');
      await tap(rules.getByRole('button', { name: '关闭' }));
      await act('新局');
      await act('四花色');
      await expect(table(page).getByText('四花色')).toBeVisible();
      await fit(page);
      await tap(deal);
      await act(launch);
      await expect(dialog.getByText('1 步')).toBeVisible();
      await tap(undo);
      await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await act('继续' + game);
      await act('关闭游戏窗口');
      await expect(undo).toBeDisabled();
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        const before = await page.evaluate((key) => localStorage.getItem(key), key);
        await act('切换主题');
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker.getByRole('button', { name: 'WPS 表格' }).click();
        await picker.getByRole('button', { name: '暗夜模式' }).click();
        await picker.getByRole('button', { name: '关闭', exact: true }).click();
        await fit(page);
        expect(await page.evaluate((key) => localStorage.getItem(key), key)).toEqual(before);
      }
      await page.evaluate((key) => localStorage.setItem(key, 'invalid'), key);
      await page.reload();
      await expect(table(page).getByRole('alert')).toContainText('无法读取存档');
      await page.evaluate((key) => {
        const board = {
          difficulty: 1,
          completed: Array(7).fill(0),
          moves: 42,
          stock: [],
          columns: [
            { cards: [1, 0], hidden: 0 },
            { cards: Array.from({ length: 11 }, (_, i) => 12 - i), hidden: 0 },
            ...Array.from({ length: 8 }, () => ({ cards: [], hidden: 0 })),
          ],
        };
        Storage.prototype.setItem.call(
          localStorage,
          key,
          JSON.stringify({ version: 1, board, history: [] }),
        );
      }, key);
      await act('重试');
      await expect(button(page, '发牌，剩余 0 轮')).toBeDisabled();
      await fit(page);
      const from = pile(page, 1).getByRole('button').first();
      const to = pile(page, 2).getByRole('button').last();
      await act('提示');
      await expect(from).toHaveAttribute('aria-pressed', 'true');
      await expect(to).toHaveAccessibleName(/可落牌/);
      await tap(to);
      await expect(table(page).getByRole('heading')).toContainText('八群小鱼');
      await tap(undo);
      if (mobile) {
        await from.tap();
        await to.tap();
      } else {
        await from.press('Enter');
        await to.press('Space');
        await expect(table(page).getByRole('heading')).toBeVisible();
        await tap(undo);
        await from.dragTo(to);
      }
      await expect(table(page).getByRole('heading')).toBeVisible();
      await page.reload();
      await expect(table(page).getByRole('heading')).toBeVisible();
      await act('再来一局');
      await expect(deal).toBeEnabled();
      await tap(page.getByRole('link', { name: '返回游戏' }));
      await expect(page.getByRole('button', { name: /摸鱼纸牌.*再玩一次/ })).toBeVisible();
    });
  }
