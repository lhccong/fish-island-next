import { expect, test, type Locator } from '@playwright/test';
import { distance, linkDistance, simulate, shiftMs, type Town } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 手动建店后委托居民扩建', async ({ page }, info) => {
      test.setTimeout(60000);
      page.setDefaultTimeout(15000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (el: Locator) => (mobile ? el.tap() : el.click());
      const act = (name: string) => tap(button(page, name));
      const key = 'fish-island:town:v2:guest';
      const read = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as Town, key);
      const now = Date.now();
      await page.clock.setFixedTime(now);
      await page.addInitScript(
        ({ id, mode, key }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          let first = true;
          Storage.prototype.setItem = function (k, v) {
            if (first && k === key && JSON.parse(v).version === 2) {
              first = false;
              throw new Error('storage');
            }
            set.call(this, k, v);
          };
        },
        { id: skin.id, mode, key },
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
        await expect(page.getByText('正在打开小镇…')).toBeVisible({ timeout: 15000 });
        await fit(page);
      } finally {
        gate.resolve();
      }
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(page.getByText('铺位 0 / 2')).toBeVisible();
      await fit(page);
      await act('海盐咖啡');
      const map = page.getByRole('group', { name: '小镇地图' });
      await map.scrollIntoViewIfNeeded();
      const box = (await map.boundingBox())!;
      const x = box.x + box.width / 2 - 74;
      const y = box.y + box.height / 2;
      if (mobile) await page.touchscreen.tap(x, y);
      else await page.mouse.click(x, y);
      await act('建造 120');
      const delegate = button(page, '交给居民扩建');
      await expect(delegate).toBeVisible();
      await expect(delegate).toHaveCSS('height', mobile ? '44px' : '32px');
      await expect(button(page, '升级 220')).toBeDisabled();
      const built = await read();
      expect(built.simulation.policy).toBe('off');
      expect(built.simulation.residents).toBe(4);
      await expect(page.locator('[data-job]')).toHaveCount(4);
      await expect(page.getByText(/商业小镇 · 4 人/)).toBeVisible();
      await fit(page);
      if (!mobile) await delegate.hover();
      await delegate.focus();
      await expect(delegate).toBeFocused();
      if (mobile) await delegate.tap();
      else await page.keyboard.press('Enter');
      await expect(page.getByText(/未能保存/)).toBeVisible();
      await fit(page);
      await act('重新读取');
      const cafe = page.getByRole('button', { name: /1 号 · 海盐咖啡/ });
      await tap(cafe);
      await act('交给居民扩建');
      await expect(button(page, '自治建设')).toHaveAttribute('aria-pressed', 'true');
      const proposal = page.getByRole('img', { name: /自治预览 · 建造贝壳集市 · 联动海盐咖啡/ });
      await expect(proposal).toBeVisible();
      await expect(page.getByRole('img', { name: /预览新增道路/ })).toBeAttached();
      await expect(page.getByText('需要 160 公款和 8 木材')).toBeVisible();
      await fit(page);
      await tap(cafe);
      await expect(proposal).toHaveCount(0);
      const grow = await read();
      let time = now;
      while (time < now + 600000 && simulate(grow, time).fund < 160) time += shiftMs;
      await page.clock.setFixedTime(time);
      await act('转向 · 朝南');
      await expect(button(page, '转向 · 朝西')).toBeVisible();
      const changed = await read();
      expect(changed.sites).toHaveLength(1);
      expect(changed.simulation.fund).toBeGreaterThanOrEqual(160);
      await act('继续自治建设');
      await expect(proposal).toBeVisible();
      await expect(page.getByRole('button', { name: /2 号 · 贝壳集市/ })).toBeAttached({
        timeout: 9000,
      });
      const saved = await read();
      expect(saved.sites[0]).toEqual(changed.sites[0]);
      expect(saved.coins).toBe(built.coins);
      expect(saved.simulation.residents).toBe(changed.simulation.residents + 1);
      await expect(page.locator('[data-job]')).toHaveCount(saved.simulation.residents);
      expect(saved.version).toBe(changed.version + 1);
      expect(saved.simulation.fund).toBe(changed.simulation.fund - 160);
      expect(saved.simulation.wood).toBe(changed.simulation.wood - 8);
      expect(distance(saved.sites[0]!, saved.sites[1]!)).toBeLessThanOrEqual(linkDistance);
      expect(saved.roads.length).toBeGreaterThan(0);
      await act('独立窗口打开摸鱼小镇');
      await expect(button(page, '自治建设')).toHaveAttribute('aria-pressed', 'true');
      await tap(cafe);
      await expect(page.getByText(/贝壳集市联动 1/)).toBeVisible();
      await fit(page);
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ ...viewport, height: 460 });
      const scroll = page.getByRole('region', { name: '摸鱼小镇内容' });
      await button(page, '修改镇名').focus();
      await expect
        .poll(() =>
          scroll.evaluate((el) => el.clientHeight <= 460 && el.scrollHeight > el.clientHeight),
        )
        .toBe(true);
      const bounds = (await scroll.boundingBox())!;
      const edge = bounds.x + bounds.width - 14,
        mid = bounds.y + bounds.height * 0.75;
      const track = scroll.locator('..').locator('[data-orientation="vertical"]');
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, edge, mid, 0, -130);
      } else {
        await page.mouse.move(edge, mid);
        await page.mouse.wheel(0, 180);
        await expect(track).toHaveCSS('opacity', '1');
      }
      await expect.poll(() => scroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await button(page, '搬迁').focus();
      await expect(button(page, '搬迁')).toBeInViewport();
      await page.setViewportSize(viewport);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await act('继续自治建设');
      await act('暂停');
      await expect(button(page, '暂停')).toHaveAttribute('aria-pressed', 'true');
      await act('关闭游戏窗口');
      await page.reload();
      await tap(cafe);
      await expect(delegate).toBeVisible();
      expect((await read()).sites).toEqual(saved.sites);
      await expect(page.locator('[data-job]')).toHaveCount(saved.simulation.residents);
      await fit(page);
    });
  }
