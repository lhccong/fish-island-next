import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 海岛自治、贸易与转入', async ({ page }, info) => {
      test.setTimeout(75000);
      page.setDefaultTimeout(20000);
      const mobile = info.project.name.startsWith('mobile');
      const act = (name: string) =>
        mobile ? button(page, name).tap() : button(page, name).click();
      const key = 'fish-island:town:v2:guest';
      const now = Date.now();
      await page.clock.setFixedTime(now);
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          let fail = !localStorage.getItem(key);
          Storage.prototype.setItem = function (name, value) {
            if (fail && name === key && JSON.parse(value).version === 1) {
              fail = false;
              throw new Error('storage');
            }
            set.call(this, name, value);
          };
        },
        { skin: skin.id, mode, key },
      );
      await page.route('https://**/*', (r) => r.abort());
      await page.route('**/api/**', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        '**/assets/town/trees.png',
        async (r) => {
          await gate.promise;
          await r.continue();
        },
        { times: 1 },
      );
      await page.goto('/game/town');
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible({ timeout: 18000 });
        await fit(page);
      } finally {
        gate.resolve();
      }
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await act('经营');
      await expect(button(page, '转入金币')).toBeDisabled();
      await fit(page);
      await act('自治建设');
      await expect(page.getByText(/未能保存/)).toBeVisible();
      await fit(page);
      await act('重新读取');
      await act('经营');
      const grow = button(page, '自治建设');
      if (!mobile) await grow.hover();
      await grow.focus();
      await expect(grow).toBeFocused();
      expect((await grow.boundingBox())!.height).toBeGreaterThanOrEqual(mobile ? 44 : 32);
      if (mobile) await grow.tap();
      else await page.keyboard.press('Enter');
      await expect(grow).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('[data-job]')).toHaveCount(3);
      await fit(page);
      await act('等高价');
      await expect(button(page, '等高价')).toHaveAttribute('aria-pressed', 'true');
      await act('等高价');
      await act('跟随居民');
      await act('换人');
      await expect(button(page, '停止跟随')).toBeVisible();
      await act('停止跟随');
      await page.clock.setFixedTime(now + 600000);
      await expect(page.getByRole('button', { name: /1 号 · 风车农场/ })).toBeAttached({
        timeout: 9000,
      });
      await act('优先贸易');
      await expect(button(page, '优先贸易')).toHaveAttribute('aria-pressed', 'true');
      const saved = () => page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), key);
      const state = await saved();
      expect(state.roads.length).toBeGreaterThan(0);
      expect(state.coins).toBe(320);
      expect(state.simulation.shift).toBe(30);
      expect(state.simulation.residents).toBe(5);
      await fit(page);
      await act('转入金币');
      expect((await saved()).coins).toBe(320 + state.simulation.fund);
      await expect(button(page, '转入金币')).toBeDisabled();
      await act('群岛');
      await expect(button(page, '稻穗屿')).toHaveAttribute('aria-pressed', 'true');
      await fit(page);
      await act('稻穗屿');
      await act('粮农');
      await expect(button(page, '稻穗屿 · 2人')).toBeVisible();
      await expect(page.getByText(/风暴停航/)).toBeVisible();
      await act('护航 4 班');
      await expect(button(page, '护航 4 班')).toBeDisabled();
      await act('增援 1 人');
      await expect(button(page, '稻穗屿 · 3人')).toBeVisible();
      await act('青松岛');
      await act('林匠');
      await act('白帆湾');
      await expect(button(page, '海商')).toBeDisabled();
      await fit(page);
      await page.clock.setFixedTime(now + 720000);
      await expect(button(page, '海商')).toBeEnabled();
      await act('海商');
      await expect(button(page, '白帆湾 · 2人')).toBeVisible();
      await page.clock.setFixedTime(now + 1500000);
      await expect(page.getByText('三岛联运 · 出口位 +3')).toBeVisible();
      await fit(page);
      await act('建造');
      await act('经营');
      await act('独立窗口打开摸鱼小镇');
      await expect(button(page, '优先贸易')).toHaveAttribute('aria-pressed', 'true');
      await fit(page);
      const original = page.viewportSize()!;
      await page.setViewportSize({ ...original, height: 460 });
      const scroll = page.getByRole('region', { name: '摸鱼小镇内容' });
      const track = scroll.locator('..').locator('[data-orientation="vertical"]');
      await button(page, '修改镇名').focus();
      await expect
        .poll(() =>
          scroll.evaluate((el) => el.clientHeight <= 460 && el.scrollHeight > el.clientHeight),
        )
        .toBe(true);
      const box = (await scroll.boundingBox())!;
      const x = box.x + box.width - 14,
        y = box.y + box.height * 0.75;
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, x, y, 0, -130);
      } else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, 180);
        await expect(track).toHaveCSS('opacity', '1');
      }
      await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await button(page, '等高价').focus();
      await expect(button(page, '等高价')).toBeInViewport();
      await page.setViewportSize(original);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await act('群岛');
      await expect(button(page, '白帆湾 · 10人')).toBeVisible();
      await act('经营');
      await act('暂停');
      await expect(button(page, '暂停')).toHaveAttribute('aria-pressed', 'true');
      await act('关闭游戏窗口');
      await page.reload();
      await act('经营');
      await expect(button(page, '暂停')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByRole('button', { name: /1 号 · 风车农场/ })).toBeAttached();
      await fit(page);
    });
  }
