import { expect, test, type Page, type Locator } from '@playwright/test';
import { columns, neighbors, waters } from '../../src/domain/fish-sweep';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const key = 'fish-island:fish-sweep:v1';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const board = (page: Page) => page.getByRole('group', { name: '扫鱼棋盘' });

async function solveShoal(page: Page, activate: (item: Locator) => Promise<void>) {
  const cells = board(page).getByRole('button');
  const flag = button(page, '浮标');
  for (let step = 0; step < columns * waters[0].rows; step++) {
    const visible = await cells.evaluateAll((items) =>
      items.map((item) => ({
        kind: item.getAttribute('data-kind'),
        number: Number(item.textContent),
      })),
    );
    if (visible.every(({ kind }) => kind !== 'water')) break;
    let move: { index: number; mark: boolean } | undefined;
    for (const [i, cell] of visible.entries()) {
      if (cell.kind !== 'clear') continue;
      const around = neighbors(i, waters[0].rows);
      const hidden = around.filter((n) => visible[n]!.kind === 'water');
      if (!hidden.length) continue;
      const remaining = cell.number - around.filter((n) => visible[n]!.kind === 'buoy').length;
      if (remaining === 0 || remaining === hidden.length) {
        move = { index: remaining ? hidden[0]! : i, mark: remaining > 0 };
        break;
      }
    }
    if (!move) throw new Error('没有可从数字推出的下一步');
    if (move.mark !== ((await flag.getAttribute('aria-pressed')) === 'true')) {
      await activate(move.mark ? flag : button(page, '探查'));
    }
    await activate(cells.nth(move.index));
  }
  await expect(page.getByText(/全部探完/)).toBeVisible();
}

async function checkFit(page: Page) {
  const game = page.getByRole('region', { name: '扫鱼', exact: true });
  expect(
    await game.evaluate(
      (root) =>
        document.documentElement.scrollWidth <= innerWidth &&
        [root, ...root.querySelectorAll('div,button,label')].every(
          (node) =>
            node.scrollWidth <= node.clientWidth + 1 &&
            node.getBoundingClientRect().right <= innerWidth + 1,
        ),
    ),
  ).toBe(true);
  const box = (await board(page).getByRole('button').first().boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
}

async function checkScroll(page: Page, mobile: boolean) {
  const viewport = page.viewportSize()!;
  const region = page.getByRole('region', { name: '扫鱼内容' });
  await page.setViewportSize({ ...viewport, height: 390 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const box = (await region.boundingBox())!;
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  const bar = region.locator('..').locator('[data-orientation="vertical"]');
  const x = box.x + box.width - 15;
  const y = box.y + box.height * 0.8;
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -100);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 100);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = button(page, '重开');
  await last.focus();
  await expect(last).toBeInViewport();
  await page.getByRole('radio', { name: '浅滩' }).focus();
  await expect(page.getByRole('radio', { name: '浅滩' })).toBeInViewport();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize(viewport);
}

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} 扫鱼整页与小窗共享三片海域`, async ({ page }, info) => {
      test.skip(info.project.name === 'mobile-chromium', '使用 375 和 390 手机视口');
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const activate = (item: Locator) => (mobile ? item.tap() : item.click());
      const launch = button(page, '独立窗口打开扫鱼');
      const cells = board(page).getByRole('button');
      const close = button(page, '关闭游戏窗口');
      const again = button(page, '再来一局');
      const sea = (name: string) => page.getByRole('radio', { name });
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          let fail = !localStorage.getItem(key);
          Storage.prototype.setItem = function (name, value) {
            if (name === key && fail) {
              fail = false;
              throw new Error('storage unavailable');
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
        (url) => /\/FishSweepPage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (r) => {
          await gate.promise;
          await r.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(button(page, '打开扫鱼').locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /fish-sweep.svg/,
      );
      await activate(launch);
      await expect(cells).toHaveCount(49);
      await checkFit(page);
      if (!mobile) {
        await activate(button(page, '最大化游戏窗口'));
        await activate(button(page, '还原游戏窗口'));
      }
      await checkScroll(page, mobile);
      const first = cells.first();
      if (mobile) {
        await activate(button(page, '浮标'));
        await activate(first);
        await activate(button(page, '探查'));
      } else {
        await first.hover();
        await first.click({ button: 'right' });
      }
      await expect(first).toHaveAttribute('data-kind', 'buoy');
      await expect(page.getByRole('alert').filter({ hasText: '进度未能保存' })).toBeVisible();
      await checkFit(page);
      await activate(button(page, '重试'));
      await expect(page.getByText(/进度未能保存/)).toHaveCount(0);
      await activate(button(page, '浮标'));
      await activate(button(page, '收起游戏窗口'));
      await activate(button(page, '继续扫鱼'));
      await expect(first).toHaveAttribute('data-kind', 'buoy');
      await activate(close);
      if (!mobile) await expect(launch).toBeFocused();
      await activate(button(page, '打开扫鱼'));
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开扫鱼' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(first).toHaveAttribute('data-kind', 'buoy');
      await expect(button(page, '浮标')).toHaveAttribute('aria-pressed', 'true');
      await first.press('ArrowRight');
      await expect(cells.nth(1)).toBeFocused();
      await expect(cells.nth(1)).toHaveCSS('outline-width', '3px');
      await first.press('f');
      await expect(first).toHaveAttribute('data-kind', 'water');
      await activate(sea('深海'));
      await expect(cells).toHaveCount(63);
      await activate(cells.nth(31));
      await expect(cells.nth(31)).toHaveAttribute('data-kind', 'clear');
      await checkFit(page);
      await activate(sea('珊瑚礁'));
      await expect(cells).toHaveCount(56);
      await activate(sea('深海'));
      await expect(cells.nth(31)).toHaveAttribute('data-kind', 'clear');
      await activate(launch);
      const fish = await page.evaluate(
        (key) => JSON.parse(localStorage.getItem(key)!).rounds.classic.ocean.fish as number[],
        key,
      );
      await activate(cells.nth(fish[0]!));
      await expect(page.getByText(/惊动了小鱼/)).toBeVisible();
      await expect(button(page, '探查')).toBeDisabled();
      await expect(page.locator('[data-kind="hit"]')).toHaveCount(1);
      await checkFit(page);
      await page.keyboard.press('Escape');
      await activate(button(page, '继续扫鱼'));
      await activate(close);
      await expect(again).toBeVisible();
      await activate(again);
      await activate(sea('浅滩'));
      await activate(cells.nth(24));
      await page.reload();
      await expect(cells.nth(24)).toHaveAttribute('data-kind', 'clear');
      const safe = await page.evaluate((key) => {
        const round = JSON.parse(localStorage.getItem(key)!).rounds.classic.shoal;
        return Array.from({ length: 49 }, (_, i) => i).filter(
          (i) => !round.fish.includes(i) && !round.opened.includes(i),
        );
      }, key);
      for (const i of safe) {
        const cell = cells.nth(i);
        if ((await cell.getAttribute('data-kind')) === 'water') await activate(cell);
      }
      await expect(page.getByText(/全部探完/)).toBeVisible();
      await expect(again).toBeEnabled();
      expect((await again.boundingBox())!.height).toBe(mobile ? 44 : 32);
      await checkFit(page);
      const toggle = page.getByRole('switch', { name: '无猜模式' });
      await expect(toggle).not.toBeChecked();
      expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      if (!mobile) {
        await toggle.hover();
        await sea('浅滩').press('Shift+Tab');
        await expect(toggle).toBeFocused();
        await expect(toggle).toHaveCSS('outline-width', '2px');
        await toggle.press('Space');
      } else await activate(toggle);
      await expect(toggle).toBeChecked();
      await expect(page.getByText(/全程可用数字推理/)).toBeVisible();
      await expect(button(page, '浮标')).toBeDisabled();
      await first.press('f');
      await expect(first).toHaveAttribute('data-kind', 'water');
      await checkFit(page);
      await activate(cells.nth(24));
      await activate(sea('深海'));
      await expect(first).toHaveAttribute('data-kind', 'water');
      await activate(sea('浅滩'));
      await activate(launch);
      await expect(toggle).toBeChecked();
      await activate(button(page, '收起游戏窗口'));
      await activate(button(page, '继续扫鱼'));
      await expect(cells.nth(24)).toHaveAttribute('data-kind', 'clear');
      await checkFit(page);
      await activate(close);
      await page.reload();
      await expect(toggle).toBeChecked();
      await expect(cells.nth(24)).toHaveAttribute('data-kind', 'clear');
      await solveShoal(page, activate);
      await activate(again);
      await expect(first).toHaveAttribute('data-kind', 'water');
      await activate(toggle);
      await expect(page.getByText(/全部探完/)).toBeVisible();
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        await activate(button(page, '切换主题'));
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker.getByRole('button', { name: 'WPS 表格' }).click();
        await picker.getByRole('button', { name: '暗夜模式' }).click();
        await picker.getByRole('button', { name: '关闭', exact: true }).click();
        await expect(page.getByText(/全部探完/)).toBeVisible();
      }
      await activate(page.getByRole('link', { name: '返回游戏' }));
      await expect(page.getByRole('button', { name: /扫鱼.*再玩一次/ })).toBeVisible();
    });
  }
