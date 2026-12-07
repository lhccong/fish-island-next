import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { assertTilePalette } from './merge-2048-palette';

const gameKey = 'fish-island:2048';
const opening = [0, 2, 2, 4, 0, 0, 0, 8, ...Array<number>(8).fill(0)];
const winning = [
  0,
  1024,
  1024,
  0,
  0,
  2,
  4,
  8,
  16,
  32,
  64,
  128,
  256,
  512,
  ...Array<number>(11).fill(0),
];
const blocked = Array.from({ length: 25 }, (_, index) => (index % 2 === 0 ? 2 : 4));
const board = (surface: Page | Locator) => surface.getByRole('group', { name: '2048 棋盘' });
const window2048 = (page: Page) => page.getByRole('dialog', { name: '2048', exact: true });
const launcher = (page: Page) =>
  page.getByRole('button', { name: '独立窗口打开2048', exact: true });

test.use({ reducedMotion: 'reduce', serviceWorkers: 'block' });

async function writeSave(page: Page, values: number[], version = 2) {
  await page.evaluate(
    ({ key, values, version }) => {
      localStorage.setItem(
        key,
        JSON.stringify({
          version,
          bestScore: 360,
          round: { board: values, score: 0, moves: 1, goalAcknowledged: false },
        }),
      );
    },
    { key: gameKey, values, version },
  );
}

function savedRound(page: Page) {
  return page.evaluate((key) => {
    const save = localStorage.getItem(key);
    return save
      ? (JSON.parse(save).round as {
          moves: number;
          score: number;
          board: number[];
          goalAcknowledged: boolean;
        })
      : null;
  }, gameKey);
}

async function swipe(page: Page, x: number, y: number, dx: number, dy: number) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + dx / 2, y: y + dy / 2 }],
  });
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: x + dx, y: y + dy }],
  });
  // Complete the drag before releasing so the next tap is a separate gesture.
  await page.waitForTimeout(120);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

async function swipeLeft(page: Page, target: Locator) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  await swipe(page, box.x + box.width * 0.75, box.y + box.height / 2, -80, 0);
}

async function assertWindowScroll(page: Page, window: Locator, width: number, height: number) {
  const mobile = width <= 760;
  await page.setViewportSize({ width, height: 420 });
  await expect
    .poll(async () => (await window.boundingBox())?.height ?? Infinity)
    .toBeLessThanOrEqual(420);
  const region = window.getByRole('region', { name: '2048内容' });
  await expect
    .poll(() => region.evaluate((element) => element.scrollHeight - element.clientHeight))
    .toBeGreaterThan(0);
  const track = region.locator('..').locator('[data-orientation="vertical"]');
  const { x, y, width: regionWidth, height: regionHeight } = (await region.boundingBox())!;
  const scrollX = x + regionWidth - 14;
  const scrollY = y + regionHeight * 0.8;
  if (mobile) {
    await expect(track).toHaveCSS('visibility', 'hidden');
    await swipe(page, scrollX, scrollY, 0, -140);
  } else {
    await page.mouse.move(scrollX, scrollY);
    await expect(track).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 200);
  }
  await expect.poll(() => region.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  const bottom = window.getByRole('button', { name: '重新开始' });
  await bottom.focus();
  await expect(bottom).toBeInViewport();
  await board(window).focus();
  await expect(board(window)).toBeInViewport();
  await page.setViewportSize({ width, height });
  await expect.poll(async () => (await window.boundingBox())?.height ?? 0).toBeGreaterThan(420);
}

async function assertBoardFits(surface: Page | Locator, width: number) {
  const bounds = (await board(surface).boundingBox())!;
  await expect(board(surface).getByRole('listitem')).toHaveCount(25);
  expect(bounds.x).toBeGreaterThanOrEqual(4);
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(width - 4);
  expect(bounds.width).toBeGreaterThanOrEqual(width > 760 ? 500 : width - 50);
  expect(Math.abs(bounds.width - bounds.height)).toBeLessThanOrEqual(1);
  expect(
    await board(surface).evaluate((element) => element.scrollWidth <= element.clientWidth),
  ).toBe(true);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390])
      test.describe(`${skin.id} ${mode} ${width}`, () => {
        const mobile = width <= 760;
        test.use({ hasTouch: mobile });
        test('将 2048 对局从目录带到整页和小窗', async ({ page }, info) => {
          const project = mobile ? `mobile-${width}` : 'desktop-chromium';
          test.skip(info.project.name !== project, '在对应的桌面或手机浏览器项目中验证');
          test.setTimeout(90_000);
          const height = mobile ? 812 : 900;
          await page.setViewportSize({ width, height });
          await page.addInitScript(
            ({ id, mode }) => {
              localStorage.setItem('fish-island:skin', id);
              localStorage.setItem('fish-island:color-mode', mode);
            },
            { id: skin.id, mode },
          );
          await page.route('https://**/*', (route) => route.abort());
          await page.route('**/api/**', (route) => route.abort());
          const gamePage = Promise.withResolvers<void>();
          await page.route(
            (url) =>
              /\/(?:src\/app\/pages\/Merge2048Page\.tsx|assets\/Merge2048Page-[\w-]+\.js)$/.test(
                url.pathname,
              ),
            async (route) => {
              await gamePage.promise;
              await route.continue();
            },
            { times: 1 },
          );
          await page.goto('/discover/games');
          const root = page.locator('html');
          await expect(root).toHaveAttribute('data-skin', skin.id);
          await expect(root).toHaveAttribute('data-color-mode', mode);
          const card = page.getByRole('button', { name: '打开2048', exact: true });
          await expect(card).toBeVisible();
          await writeSave(page, opening, 1);
          if (skin.id === 'moyu-island' && mode === 'light') {
            await card.scrollIntoViewIfNeeded();
            await page.screenshot({ path: info.outputPath('2048-catalog.png') });
          }

          const catalogLauncher = launcher(page);
          if (mobile) await catalogLauncher.tap();
          else await catalogLauncher.press('Enter');
          const window = window2048(page);
          await expect(board(window)).toBeVisible();
          await assertBoardFits(window, width);
          await expect(board(window).getByText('第 2 行第 4 列，8', { exact: true })).toHaveCount(
            1,
          );
          if (skin.id === 'pixel-island' && width === 1440) {
            await window.screenshot({ path: info.outputPath('2048-window.png') });
          }
          expect(
            await window.getByRole('region', { name: '2048内容' }).evaluate((element) => {
              return (
                element.scrollWidth <= element.clientWidth &&
                parseFloat(getComputedStyle(element).paddingInlineEnd) >=
                  (innerWidth <= 760 ? 20 : 24)
              );
            }),
          ).toBe(true);
          if (mobile) await swipeLeft(page, board(window));
          else await board(window).press('ArrowLeft');
          const snapshot = await savedRound(page);
          expect(snapshot).toMatchObject({ moves: 2, score: 4 });
          expect(snapshot?.board.slice(0, 2)).toEqual([4, 4]);
          await assertWindowScroll(page, window, width, height);
          const minimize = window.getByRole('button', { name: '收起游戏窗口' });
          if (mobile) await minimize.tap();
          else await minimize.press('Enter');
          await expect(window).toBeHidden();
          const resume = page.getByRole('button', { name: '继续2048' });
          await expect(resume).toBeVisible();
          if (mobile) await resume.tap();
          else await resume.press('Enter');
          await expect(board(window)).toBeVisible();
          expect(await savedRound(page)).toEqual(snapshot);
          const close = window.getByRole('button', { name: '关闭游戏窗口' });
          if (mobile) await close.tap();
          else await close.press('Enter');
          if (!mobile) await expect(catalogLauncher).toBeFocused();
          await expect(window).toBeHidden();

          if (mobile) await card.tap();
          else await card.press('Enter');
          await expect(page).toHaveURL('/game/2048');
          try {
            await expect(
              page.locator('[data-loading-indicator]').filter({ hasText: '正在打开 2048…' }),
            ).toBeVisible();
          } finally {
            gamePage.resolve();
          }
          await expect(board(page)).toBeVisible();
          await assertBoardFits(page, width);
          await expect(page.getByText('360', { exact: true })).toBeVisible();
          expect(await savedRound(page)).toEqual(snapshot);
          const right = page.getByRole('button', { name: '向右移动' });
          expect((await right.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          if (mobile) await right.tap();
          else await right.press('Enter');
          await expect(board(page)).toBeFocused();
          const afterRight = await savedRound(page);
          expect(afterRight).toMatchObject({ moves: 3 });

          const restart = page.getByRole('button', { name: '重新开始' });
          if (mobile) await restart.tap();
          else await restart.press('Enter');
          const confirm = page.getByRole('dialog', { name: '重新开始？' });
          await expect(confirm).toBeVisible();
          await page.keyboard.press('ArrowLeft');
          expect(await savedRound(page)).toEqual(afterRight);
          await page.keyboard.press('Escape');
          await expect(confirm).toBeHidden();
          await expect(restart).toBeFocused();
          if (skin.id === 'moyu-island' || (skin.id === 'wps' && width === 390)) {
            await page.screenshot({ path: info.outputPath('2048-page.png') });
          }

          if (mobile) await launcher(page).tap();
          else await launcher(page).press('Enter');
          await expect(board(window)).toBeVisible();
          expect(await board(page).count()).toBe(1);
          if (mobile) await close.tap();
          else await close.press('Enter');
          await expect(board(page)).toBeVisible();
          await expect(page.getByRole('link', { name: '返回游戏' })).toBeVisible();
          expect(await savedRound(page)).toEqual(afterRight);
          if (width === 1440 && skin.id === 'moyu-island' && mode === 'light') {
            const tiles = await board(page).getByRole('listitem').allTextContents();
            await page.getByRole('button', { name: '切换主题', exact: true }).click();
            const picker = page.getByRole('dialog', { name: '主题模式' });
            await picker.getByRole('button', { name: 'WPS 表格' }).click();
            await picker.getByRole('button', { name: '暗夜模式' }).click();
            await expect(root).toHaveAttribute('data-skin', 'wps');
            await expect(root).toHaveAttribute('data-color-mode', 'dark');
            await picker.getByRole('button', { name: '关闭', exact: true }).click();
            expect(await board(page).getByRole('listitem').allTextContents()).toEqual(tiles);
            expect(await savedRound(page)).toEqual(afterRight);
          }

          await writeSave(page, winning);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(board(page).locator('[data-level]')).toHaveCount(11);
          await assertTilePalette(board(page).locator('[data-level]'), 10);
          if (skin.id === 'pixel-island' && width !== 375) {
            await board(page).screenshot({ path: info.outputPath('2048-palette.png') });
          }
          if (mobile) await swipeLeft(page, board(page));
          else await board(page).press('ArrowLeft');
          await expect(page.getByText('已合成 2048！可以继续挑战。')).toBeVisible();
          await expect(right).toBeDisabled();
          const goalTile = board(page).locator('[data-level="11"]');
          await expect(goalTile).toHaveText('2048');
          await assertTilePalette(goalTile, 1);
          const continuePlay = page.getByRole('button', { name: '继续挑战' });
          if (mobile) await continuePlay.tap();
          else await continuePlay.press('Enter');
          await expect(right).toBeEnabled();
          expect(await savedRound(page)).toMatchObject({ goalAcknowledged: true, score: 2048 });

          await writeSave(page, blocked);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(page.getByText('没有可移动的方块，本局结束。')).toBeVisible();
          const again = page.getByRole('button', { name: '再玩一次' });
          if (mobile) await again.tap();
          else await again.press('Enter');
          expect((await savedRound(page))?.board.filter(Boolean)).toHaveLength(2);

          await page.evaluate((key) => localStorage.setItem(key, '{incomplete'), gameKey);
          await page.reload({ waitUntil: 'domcontentloaded' });
          await expect(page.getByText('存档无法恢复，已开启新一局。')).toBeVisible();
          await expect(board(page).locator('[data-level]')).toHaveCount(2);
          await page.getByRole('link', { name: '返回游戏' }).click();
          await expect(page.getByRole('button', { name: '2048 再玩一次' })).toBeVisible();
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
        });
      });
