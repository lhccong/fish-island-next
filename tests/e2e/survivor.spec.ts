import { expect, test, type Page, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { key, region, button, fit, finish, verifyModes, verifyGuide } from './survivor-modes';
import { swipe } from './merge-2048-motion';
async function scrollWindow(page: Page, mobile: boolean, act: (el: Locator) => Promise<void>) {
  const size = page.viewportSize()!;
  await page.setViewportSize({ ...size, height: 390 });
  const area = page.getByRole('region', { name: '摸鱼幸存者内容' });
  const bar = area.locator('..').locator('[data-orientation=vertical]');
  await expect
    .poll(() => area.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  expect(
    await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  const rect = (await area.boundingBox())!;
  const x = rect.x + rect.width - 15,
    y = rect.y + rect.height * 0.78;
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -90);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 85);
  }
  await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await button(page, '开始冒险').focus();
  await expect(button(page, '开始冒险')).toBeInViewport();
  await area.evaluate((el) => (el.scrollTop = el.scrollHeight));
  const offset = await area.evaluate((el) => el.scrollTop);
  await act(button(page, '收起游戏窗口'));
  await act(button(page, '继续摸鱼幸存者'));
  await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBe(offset);
  const first = region(page).getByRole('button').first();
  await first.focus();
  await expect(first).toBeInViewport();
  await fit(page);
  await page.setViewportSize(size);
}
test.use({ serviceWorkers: 'block' });
test.describe.configure({ timeout: 150000 });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 摸鱼幸存者', async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const act = (el: Locator) => (mobile ? el.tap() : el.click());
      const btn = (name: string) => button(page, name);
      const launch = btn('独立窗口打开摸鱼幸存者');
      const game = region(page);
      const arena = game.locator('canvas[tabindex]');
      const alert = game.getByRole('alert');
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const get = Storage.prototype.getItem,
            set = Storage.prototype.setItem;
          let read = !localStorage.getItem(key),
            write = read;
          Storage.prototype.getItem = function (name) {
            if (name === key && read) {
              read = false;
              throw new Error('read');
            }
            return get.call(this, name);
          };
          Storage.prototype.setItem = function (name, value) {
            if (name === key && write) {
              write = false;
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
        (url) => /\/SurvivorPage(?:\.tsx|-[\w-]+\.js)$/.test(url.pathname),
        async (route) => {
          await gate.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const card = btn('打开摸鱼幸存者');
      await expect(card.locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /survivor.svg/,
      );
      if (!mobile) await card.hover();
      await act(launch);
      await expect(alert).toContainText('读取失败');
      await fit(page);
      await act(btn('重试'));
      await expect(alert).toHaveCount(0);
      if (!mobile) {
        await act(btn('最大化游戏窗口'));
        await fit(page);
        await act(btn('还原游戏窗口'));
      }
      await scrollWindow(page, mobile, act);
      await verifyGuide(page, act);
      await act(btn('选择关卡'));
      const map = game.getByRole('group', { name: '关卡地图' });
      await expect(map.getByRole('button')).toHaveCount(50);
      await expect(btn('第 50 关，未解锁')).toBeDisabled();
      await fit(page);
      await btn('第 1 关').focus();
      await page.keyboard.press('Escape');
      await expect(btn('选择关卡')).toBeFocused();
      await act(btn('选择关卡'));
      await act(btn('第 1 关'));
      await expect(btn('选择关卡')).toBeFocused();
      const endless = game.getByRole('button', { name: /无尽模式/ });
      await act(endless);
      await expect(endless).toHaveAttribute('aria-pressed', 'true');
      await fit(page);
      await act(game.getByRole('button', { name: /关卡模式/ }));
      const mint = game.getByRole('button', { name: /薄荷鲀/ });
      if (!mobile) await mint.hover();
      await act(mint);
      await expect(mint).toHaveAttribute('aria-pressed', 'true');
      await act(btn('开始冒险'));
      await expect(alert).toContainText('未能保存');
      await act(btn('重试'));
      await expect(alert).toHaveCount(0);
      await expect(arena).toBeVisible();
      const box = (await arena.boundingBox())!;
      if (mobile) await swipe(page, box.x + box.width / 2, box.y + box.height / 2, 65, 0);
      else await arena.press('ArrowRight', { delay: 110 });
      await act(btn('收起游戏窗口'));
      await act(btn('继续摸鱼幸存者'));
      await expect(game.getByRole('status')).toHaveText('已暂停');
      await act(btn('关闭游戏窗口'));
      if (!mobile) await expect(launch).toBeFocused();
      await act(card);
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开摸鱼幸存者' }),
        ).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(game).toContainText('薄荷鲀');
      await act(btn('继续冒险'));
      await fit(page);
      const field = await arena.elementHandle();
      await expect(btn('刷新 (2)')).toBeVisible({ timeout: 18000 });
      await expect(arena).toBeVisible();
      await expect(arena).toHaveAttribute('inert', '');
      const frame = () => field!.evaluate((canvas) => (canvas as HTMLCanvasElement).toDataURL());
      const frozen = await frame();
      const placement = await arena.evaluate((canvas) => {
        const board = canvas.getBoundingClientRect();
        const title = canvas.parentElement!.querySelector('h3')!.getBoundingClientRect();
        return {
          overlap: title.top < board.bottom && title.bottom > board.top,
          visible: board.bottom > 0 && board.top < innerHeight,
        };
      });
      expect(placement.visible).toBe(true);
      if (!mobile) expect(placement.overlap).toBe(true);
      await fit(page);
      const choices = game.locator('button[data-tier]');
      await expect(choices).toHaveCount(3);
      for (const option of await choices.all()) await expect(option).toBeVisible();
      await expect(choices.first()).toBeFocused();
      await act(btn('刷新 (2)'));
      await act(btn('刷新 (1)'));
      await expect(btn('刷新 (0)')).toBeDisabled();
      expect((await frame()) === frozen).toBe(true);
      if (!mobile) await choices.first().hover();
      const name = await choices.first().locator('strong').innerText();
      await act(choices.first());
      await expect(game.getByRole('complementary')).toContainText(name);
      await expect(arena).toBeFocused();
      expect(await field!.evaluate((el) => el.isConnected && !el.hasAttribute('inert'))).toBe(true);
      await field!.dispose();
      if (mobile) await act(btn('暂停'));
      else await arena.press('Space');
      await expect(game).toContainText('已暂停');
      await act(btn('返回大厅'));
      await page.keyboard.press('Escape');
      await expect(btn('返回大厅')).toBeFocused();
      await act(launch);
      await expect(game).toContainText(name);
      await page.keyboard.press('Escape');
      await act(btn('继续摸鱼幸存者'));
      await act(btn('关闭游戏窗口'));
      await page.reload();
      await expect(game).toContainText(name);
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        await act(btn('切换主题'));
        const dialog = page.getByRole('dialog', { name: '主题模式' });
        await act(dialog.getByRole('button', { name: 'WPS 表格' }));
        await act(dialog.getByRole('button', { name: '暗夜模式' }));
        await act(dialog.getByRole('button', { name: '关闭', exact: true }));
        await expect(game).toContainText(name);
      }
      await act(page.getByRole('link', { name: '返回游戏' }));
      await act(page.getByRole('button', { name: /摸鱼幸存者.*再玩一次/ }));
      await expect(game).toContainText(name);
      await finish(page, true, act);
      await act(btn('下一关'));
      await expect(game).toContainText('第 2 关 · 1/10 波');
      await expect(arena).toBeVisible();
      await act(btn('暂停'));
      await finish(page, false, act);
      await act(btn('返回大厅'));
      await expect(btn('开始冒险')).toBeVisible();
      await verifyModes(page, act);
    });
  }
