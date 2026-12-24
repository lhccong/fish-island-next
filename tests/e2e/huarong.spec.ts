import { test, expect, type Page, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const key = 'fish-island:huarong:v1';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const game = (page: Page) => page.getByRole('region', { name: '摸鱼华容道', exact: true });
const board = (page: Page) => page.getByRole('group', { name: '摸鱼华容道棋盘' });

async function expectArtwork(page: Page) {
  const tiles = board(page).locator('[data-kind]');
  await expect(tiles).toHaveCount(10);
  await expect
    .poll(() =>
      tiles.evaluateAll((buttons) =>
        buttons.every((button) => {
          const art = button.querySelector('use');
          return (
            !button.textContent?.trim() &&
            art &&
            art.getBBox().width > 20 &&
            art.getAttribute('href')?.endsWith('#' + button.getAttribute('data-kind'))
          );
        }),
      ),
    )
    .toBe(true);
  await expect(game(page).getByRole('img', { name: '出海口' })).toBeVisible();
}

async function fit(page: Page) {
  await expect(board(page)).toBeVisible();
  const issues = await game(page).evaluate((root) => {
    const nodes = [root, ...root.querySelectorAll('div,button,header,label,p')];
    return nodes
      .filter((el) => {
        const box = el.getBoundingClientRect();
        return (
          box.right > innerWidth + 1 ||
          box.left < -1 ||
          el.scrollWidth > el.clientWidth + 1 ||
          (el.hasAttribute('data-kind') && Math.min(box.width, box.height) < 44)
        );
      })
      .map((el) => el.className);
  });
  expect(issues).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}

async function checkScroll(page: Page, mobile: boolean, activate: (el: Locator) => Promise<void>) {
  const size = page.viewportSize()!;
  const region = page.getByRole('region', { name: '摸鱼华容道内容' });
  await page.setViewportSize({ ...size, height: 390 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const rect = (await region.boundingBox())!;
  const bar = region.locator('..').locator('[data-orientation="vertical"]');
  const x = rect.x + rect.width - 15,
    y = rect.y + rect.height * 0.8;
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -90);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 100);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await fit(page);
  const last = button(page, '提示');
  await last.focus();
  await expect(last).toBeInViewport();
  const offset = await region.evaluate((el) => el.scrollTop);
  await activate(button(page, '收起游戏窗口'));
  await activate(button(page, '继续摸鱼华容道'));
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(offset);
  const first = page.getByRole('radio', { name: '浅水湾' });
  await first.focus();
  await expect(first).toBeInViewport();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize(size);
}

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 摸鱼华容道整页与独立小窗', async ({ page }, info) => {
      test.setTimeout(90000);
      const mobile = info.project.name.startsWith('mobile');
      const activate = (el: Locator) => (mobile ? el.tap() : el.click());
      const launch = button(page, '独立窗口打开摸鱼华容道');
      const btn = (name: string) => button(page, name);
      const level = (name: string) => page.getByRole('radio', { name });
      const piece = (name: string) =>
        board(page).getByRole('button', { name: new RegExp('^' + name + '，') });
      const steps = (n: number) =>
        expect(game(page).getByText(n + ' 步', { exact: true })).toBeVisible();
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          const get = Storage.prototype.getItem;
          let fail = !localStorage.getItem(key);
          let unreadable = fail;
          Storage.prototype.getItem = function (name) {
            if (name === key && unreadable) {
              unreadable = false;
              throw new Error('read failed');
            }
            return get.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (name === key && fail) {
              fail = false;
              throw new Error('write failed');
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
        (url) => /\/HuarongPage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (r) => {
          await gate.promise;
          await r.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(btn('打开摸鱼华容道').locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /huarong.svg/,
      );
      await activate(launch);
      await expect(game(page).getByRole('alert')).toContainText('读取失败');
      await expectArtwork(page);
      await fit(page);
      await activate(btn('重试'));
      await expect(game(page).getByRole('alert')).toHaveCount(0);
      await expect(level('深海迷宫')).toBeChecked();
      await steps(0);
      await expect(btn('撤销')).toBeDisabled();
      if (!mobile) {
        await activate(btn('最大化游戏窗口'));
        await fit(page);
        await activate(btn('还原游戏窗口'));
      }
      await checkScroll(page, mobile, activate);
      const shell = piece('贝壳丙');
      await shell.scrollIntoViewIfNeeded();
      const box = (await shell.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      if (mobile) await swipe(page, x, y, 55, 0);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x + 55, y, { steps: 4 });
        await page.mouse.up();
      }
      await steps(1);
      await expect(game(page).getByRole('alert')).toContainText('未能保存');
      await fit(page);
      await activate(btn('重试'));
      await expect(game(page).getByRole('alert')).toHaveCount(0);
      await activate(btn('收起游戏窗口'));
      await activate(btn('继续摸鱼华容道'));
      await steps(1);
      await activate(btn('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await activate(btn('打开摸鱼华容道'));
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开摸鱼华容道' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await steps(1);
      await expectArtwork(page);
      await fit(page);
      await activate(shell);
      await expect(shell).toHaveAttribute('aria-pressed', 'true');
      await activate(btn('贝壳丙向右移动'));
      await steps(2);
      await shell.press('ArrowLeft');
      await steps(3);
      await expect(shell).toBeFocused();
      await expect(shell).toHaveCSS('outline-width', '3px');
      await activate(btn('撤销'));
      await steps(2);
      await activate(btn('重开'));
      await page.keyboard.press('Escape');
      await expect(btn('重开')).toBeFocused();
      await steps(2);
      await activate(btn('重开'));
      await activate(btn('重新开始'));
      await steps(0);
      await activate(btn('提示'));
      await expect(game(page).locator('[data-loading-indicator]')).toBeVisible();
      await activate(btn('走这步'));
      await steps(1);
      await activate(level('珊瑚礁'));
      await steps(0);
      await activate(level('深海迷宫'));
      await steps(1);
      await activate(level('浅水湾'));
      await activate(launch);
      await activate(piece('贝壳乙'));
      await steps(1);
      await page.keyboard.press('Escape');
      await activate(btn('继续摸鱼华容道'));
      await activate(btn('关闭游戏窗口'));
      await steps(1);
      await page.reload();
      await expect(board(page)).toBeVisible({ timeout: 15000 });
      await steps(1);
      await expect(level('浅水湾')).toBeChecked();
      const path = [
        ['贝壳丙', 'Right'],
        ['贝壳乙', 'Right'],
        ['小鱼', 'Down'],
        ['贝壳甲', 'Left'],
        ['贝壳甲', 'Left'],
        ['贝壳丁', 'Left'],
        ['贝壳丁', 'Left'],
        ['蓝鲸', 'Up'],
        ['贝壳乙', 'Up'],
        ['贝壳乙', 'Right'],
        ['小鱼', 'Right'],
      ] as const;
      for (const [name, direction] of path) await piece(name).press('Arrow' + direction);
      await expect(game(page).getByText(/游回大海/)).toBeVisible();
      await expect(btn('提示')).toBeDisabled();
      await expect(game(page).getByText('最佳 12 步')).toBeVisible();
      await fit(page);
      const again = btn('再来一局');
      expect((await again.boundingBox())!.height).toBe(mobile ? 44 : 32);
      await activate(again);
      await steps(0);
      await expect(game(page).getByText('最佳 12 步')).toBeVisible();
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        await activate(piece('贝壳乙'));
        await activate(btn('切换主题'));
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker.getByRole('button', { name: 'WPS 表格' }).click();
        await picker.getByRole('button', { name: '暗夜模式' }).click();
        await picker.getByRole('button', { name: '关闭', exact: true }).click();
        await steps(1);
        await fit(page);
      }
      await activate(page.getByRole('link', { name: '返回游戏' }));
      await activate(page.getByRole('button', { name: /摸鱼华容道.*再玩一次/ }));
      await expect(level('浅水湾')).toBeChecked();
      const images = Promise.withResolvers<void>();
      await page.route('**/assets/huarong.svg*', async (route) => {
        await images.promise;
        await route.abort();
      });
      await page.reload({ waitUntil: 'domcontentloaded' });
      try {
        await expect(
          game(page).locator('[data-loading-indicator]').filter({ hasText: '正在准备棋盘' }),
        ).toBeVisible();
      } finally {
        images.resolve();
      }
      await expect(board(page).locator('[data-kind] svg.lucide')).toHaveCount(10);
      await fit(page);
      await piece('贝壳丙').press('ArrowRight');
      await expect(piece('贝壳丙')).toHaveAccessibleName(/第5行第4列/);
      await expect(btn('撤销')).toBeEnabled();
    });
  }
