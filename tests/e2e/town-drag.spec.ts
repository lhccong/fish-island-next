import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';
import { button, fit } from './town-layout';
test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 空草地和触控拖放', async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      const map = page.getByRole('group', { name: '小镇地图' });
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skin: skin.id, mode },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      await page.goto('/game/town');
      await expect(button(page, '选择建造位置')).toBeAttached();
      await expect(button(page, '渔夫阿海，开始钓鱼')).toBeAttached();
      await expect(map.getByRole('button', { name: /号 ·/ })).toHaveCount(0);
      await fit(page);
      const drag = async (name: string, dx: number, dy: number) => {
        const source = button(page, name);
        await source.scrollIntoViewIfNeeded();
        const box = (await map.boundingBox())!;
        const s = Number(await map.getAttribute('data-zoom'));
        const b = (await source.boundingBox())!;
        const x = b.x + b.width / 2,
          y = b.y + b.height / 2;
        const xx = box.x + box.width / 2 + dx * s,
          yy = box.y + box.height / 2 + dy * s;
        if (mobile) await swipe(page, x, y, xx - x, yy - y);
        else {
          await page.mouse.move(x, y);
          await page.mouse.down();
          await page.mouse.move(xx, yy, { steps: 5 });
          await page.mouse.up();
        }
      };
      const grid = map.locator('[data-build-grid]');
      await expect(grid).toHaveCount(0);
      await drag('风车农场', -90, -92);
      await expect(grid).toBeVisible();
      const turn = button(page, '转向 · 朝南');
      await expect(turn).toHaveCSS('height', mobile ? '44px' : '32px');
      if (!mobile) await turn.hover();
      await turn.focus();
      await page.keyboard.press('Enter');
      await expect(map.locator('[data-facing="1"]')).toBeVisible();
      await fit(page);
      await act('建造 100');
      const farm = '1 号 · 风车农场 · 麦麦';
      await expect(button(page, farm)).toBeVisible();
      await expect(grid).toHaveCount(0);
      await act('搬迁');
      await expect(grid).toBeVisible();
      await act('转向 · 朝西');
      await act('取消');
      await expect(grid).toHaveCount(0);
      await expect(button(page, farm).locator('[data-facing="1"]')).toBeVisible();
      for (const name of ['西', '北', '东', '南']) await act('转向 · 朝' + name);
      await expect(button(page, '转向 · 朝西')).toBeEnabled();
      await fit(page);
      await drag(farm, -100, 85);
      await act('景观');
      await drag('湖泊', -80, -80);
      await drag('山峰', 85, -80);
      await drag('麦田', 90, 65);
      await drag('橡树', -5, 85);
      await expect(button(page, '橡树 4')).toBeVisible();
      await fit(page);
      await drag('橡树 4', -100, 85);
      await expect(map.getByRole('alert')).toContainText('离建筑太近');
      await drag('湖泊 1', -80, -50);
      await drag('山峰 2', 85, -35);
      await drag('麦田 3', 90, 115);
      await drag('橡树 4', -5, 130);
      await page.reload();
      await expect(button(page, '湖泊 1')).toBeVisible();
      const saved = await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem('fish-island:town:v2:guest')!) as {
            sites: { y: number; facing: number }[];
            scenery: { y: number }[];
            coins: number;
          },
      );
      expect(saved.sites[0]!.facing).toBe(1);
      expect(saved.coins).toBe(220);
      expect(saved.sites[0]).toMatchObject({ x: 672, y: 564 });
      expect(saved.scenery[3]).toMatchObject({ x: 780, y: 600 });
      [430, 445, 595].forEach((y, i) => expect(Math.abs(saved.scenery[i]!.y - y)).toBeLessThan(3));
      await act('湖泊 1');
      await fit(page);
      await act('移除景观');
      await expect(button(page, '湖泊 1')).toHaveCount(0);
      await act('建造');
      await drag('海盐咖啡', -95, -92);
      await act('建造 120');
      await expect(button(page, '2 号 · 海盐咖啡 · 小满')).toBeVisible();
      await fit(page);
    });
  }
