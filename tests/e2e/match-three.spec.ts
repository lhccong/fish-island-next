import { expect, test, type Page, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const key = 'fish-island:match-three:v1';
const game = (page: Page) => page.getByRole('region', { name: '海岛消消乐', exact: true });
const board = (page: Page) => page.getByRole('group', { name: '海岛消消乐棋盘' });
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const cells = (page: Page) => board(page).getByRole('button');

async function fit(page: Page) {
  await expect(board(page)).toHaveAttribute('aria-busy', 'false');
  await expect(cells(page)).toHaveCount(36);
  const errors = await game(page).evaluate((root) =>
    [root, ...root.querySelectorAll('div,button,p,header')]
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.left < -1 ||
          box.right > innerWidth + 1 ||
          el.scrollWidth > el.clientWidth + 1 ||
          (el.hasAttribute('data-kind') && Math.min(box.width, box.height) < 44)
        );
      })
      .map((el) => el.className),
  );
  expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function scrollWindow(
  page: Page,
  mobile: boolean,
  activate: (btn: Locator) => Promise<void>,
) {
  const size = page.viewportSize()!;
  const region = page.getByRole('region', { name: '海岛消消乐内容' });
  await page.setViewportSize({ ...size, height: 390 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const bar = region.locator('..').locator('[data-orientation="vertical"]');
  const box = (await region.boundingBox())!;
  const x = box.x + box.width - 14,
    y = box.y + box.height * 0.75;
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -90);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 90);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = btn(page, '提示');
  await last.focus();
  await expect(last).toBeInViewport();
  await expect.poll(() => region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  const top = await region.evaluate((el) => el.scrollTop);
  await activate(btn(page, '收起游戏窗口'));
  await activate(btn(page, '继续海岛消消乐'));
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(top);
  await cells(page).first().focus();
  await expect(cells(page).first()).toBeInViewport();
  await page.setViewportSize(size);
}

async function saveRound(page: Page, moves: number, score: number) {
  await page.evaluate(
    ({ key, moves, score }) => {
      const board = '004220033412400330102324430223431031'.split('').map(Number);
      localStorage.setItem(key, JSON.stringify({ board, level: 1, score, best: score, moves }));
    },
    { key, moves, score },
  );
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(board(page)).toBeVisible();
}

test.use({ serviceWorkers: 'block' });
test('海岛消消乐插画失败回退、减少动态效果和换肤', async ({ page }, info) => {
  const mobile = info.project.name.startsWith('mobile');
  const activate = (el: Locator) => (mobile ? el.tap() : el.click());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.route('**/api/**', (r) => r.abort());
  await page.route('https://**/*', (r) => r.abort());
  const gate = Promise.withResolvers<void>();
  await page.route('**/assets/match-three.svg', async (route) => {
    await gate.promise;
    await route.abort();
  });
  await page.goto('/game/match-three', { waitUntil: 'domcontentloaded' });
  try {
    await expect(game(page).locator('[data-loading-indicator]')).toContainText('正在准备棋盘');
  } finally {
    gate.resolve();
  }
  await expect(board(page).locator('svg.lucide')).toHaveCount(36);
  await saveRound(page, 10, 60);
  await activate(cells(page).nth(6));
  if (!mobile) {
    await activate(btn(page, '切换主题'));
    const dialog = page.getByRole('dialog', { name: '主题模式' });
    await dialog.getByRole('button', { name: 'WPS 表格' }).click();
    await dialog.getByRole('button', { name: '暗夜模式' }).click();
    await dialog.getByRole('button', { name: '关闭', exact: true }).click();
    await expect(cells(page).nth(6)).toHaveAttribute('aria-pressed', 'true');
    await expect(game(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '60');
  }
  await activate(cells(page).nth(7));
  await expect(board(page).locator('[data-effect]')).toHaveCount(0);
  await fit(page);
  await expect(game(page).getByRole('progressbar')).not.toHaveAttribute('aria-valuenow', '60');
  await saveRound(page, 10, 60);
  await activate(btn(page, '重开'));
  await activate(btn(page, '重新开始'));
  await expect(game(page).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  await expect(game(page).getByText('最高分 60')).toBeVisible();
});
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 海岛消消乐整页与小窗', async ({ page }, info) => {
      test.setTimeout(90000);
      const mobile = info.project.name.startsWith('mobile');
      const activate = (el: Locator) => (mobile ? el.tap() : el.click());
      const button = (name: string) => btn(page, name);
      const launch = button('独立窗口打开海岛消消乐');
      const progress = game(page).getByRole('progressbar');
      const tile = (id: number) => cells(page).nth(id);
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          if (localStorage.getItem(key)) return;
          const read = Storage.prototype.getItem,
            write = Storage.prototype.setItem;
          let failRead = true,
            failWrite = true;
          Storage.prototype.getItem = function (name) {
            if (name === key && failRead) {
              failRead = false;
              throw Error('read');
            }
            return read.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (name === key && failWrite) {
              failWrite = false;
              throw Error('write');
            }
            write.call(this, name, value);
          };
        },
        { skin: skin.id, mode, key },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        (url) => /\/MatchThreePage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const card = button('打开海岛消消乐');
      await expect(card.locator('img')).toBeVisible();
      expect(
        await card.locator('img').evaluate((el) => (el as HTMLImageElement).naturalWidth),
      ).toBeGreaterThan(0);
      await activate(launch);
      await expect(game(page).getByRole('alert')).toContainText('读取失败');
      await fit(page);
      await activate(button('重试'));
      await expect(game(page).getByRole('alert')).toHaveCount(0);
      await expect(progress).toHaveAttribute('aria-valuenow', '0');
      await expect(button('重开')).toBeDisabled();
      await expect
        .poll(() =>
          board(page)
            .locator('use')
            .evaluateAll(
              (nodes) =>
                nodes.length === 36 &&
                nodes.every((n) => (n as SVGUseElement).getBBox().width > 20),
            ),
        )
        .toBe(true);
      if (!mobile) {
        await activate(button('最大化游戏窗口'));
        await fit(page);
        await activate(button('还原游戏窗口'));
      }
      await scrollWindow(page, mobile, activate);
      const tip = button('提示');
      expect((await tip.boundingBox())!.height).toBe(mobile ? 44 : 32);
      if (!mobile) await tip.hover();
      await activate(tip);
      const pair = board(page).locator('[data-hint]');
      await expect(pair).toHaveCount(2);
      await pair.first().scrollIntoViewIfNeeded();
      const [a, b] = await Promise.all([pair.first().boundingBox(), pair.last().boundingBox()]);
      const x = a!.x + a!.width / 2,
        y = a!.y + a!.height / 2;
      if (mobile) await swipe(page, x, y, b!.x - a!.x, b!.y - a!.y);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + b!.x - a!.x, y + b!.y - a!.y, { steps: 4 });
        await page.mouse.up();
      }
      await expect(game(page).getByRole('alert')).toContainText('未能保存');
      await fit(page);
      await activate(button('重试'));
      await expect(game(page).getByRole('alert')).toHaveCount(0);
      const score = await progress.getAttribute('aria-valuenow');
      expect(Number(score)).toBeGreaterThan(0);
      await activate(button('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await activate(card);
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开海岛消消乐' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(progress).toHaveAttribute('aria-valuenow', score!);
      await fit(page);
      await activate(launch);
      await expect(progress).toHaveAttribute('aria-valuenow', score!);
      await page.keyboard.press('Escape');
      await activate(button('继续海岛消消乐'));
      await activate(button('关闭游戏窗口'));
      await page.reload();
      await expect(progress).toHaveAttribute('aria-valuenow', score!);
      await saveRound(page, 1, 390);
      await activate(tile(0));
      await expect(tile(0)).toHaveAttribute('aria-pressed', 'true');
      await activate(tile(1));
      await expect(game(page).getByRole('status')).toContainText('未扣步数');
      await fit(page);
      await expect(progress).toHaveAttribute('aria-valuenow', '390');
      await activate(button('重开'));
      await page.keyboard.press('Escape');
      await expect(button('重开')).toBeFocused();
      await tile(6).press('Enter');
      await page.keyboard.press('ArrowRight');
      await expect(tile(7)).toBeFocused();
      await expect(tile(7)).toHaveCSS('outline-width', '3px');
      await page.keyboard.press('Enter');
      await expect(game(page).getByRole('status')).toContainText('过关');
      await fit(page);
      await activate(button('下一关'));
      await expect(game(page).getByRole('heading')).toHaveText(/第 2 关/);
      await activate(tip);
      await activate(button('交换这对'));
      await fit(page);
      await saveRound(page, 0, 360);
      await expect(game(page).getByRole('status')).toContainText('步数用完');
      await fit(page);
      await activate(button('再试一次'));
      await expect(progress).toHaveAttribute('aria-valuenow', '0');
      await expect(game(page).getByText('最高分 360')).toBeVisible();
      await activate(page.getByRole('link', { name: '返回游戏' }));
      await activate(page.getByRole('button', { name: /海岛消消乐.*再玩一次/ }));
      await fit(page);
    });
  }
