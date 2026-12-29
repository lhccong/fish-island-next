import { expect, test } from '@playwright/test';
import { changeTown, roadLine, startTown } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

function street() {
  const start = { ...startTown(Date.now()), coins: 10000, slots: 4, permits: { bakery: 3 } };
  let town = changeTown(
    start,
    { type: 'build', kind: 'farm', at: { x: 672, y: 468 } },
    start.updated,
  );
  for (const x of [744, 816, 888]) {
    town = changeTown(town, { type: 'build', kind: 'bakery', at: { x, y: 468 } }, start.updated);
  }
  return { ...town, roads: roadLine({ x: 684, y: 528 }, { x: 876, y: 528 }) };
}

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 沿路围栏和第三座联动店', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const act = (name: string) =>
        mobile ? button(page, name).tap() : button(page, name).click();
      await page.addInitScript(
        ({ id, mode, town }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          const key = 'fish-island:town:v2:guest';
          localStorage.setItem(key, JSON.stringify(town));
          const set = Storage.prototype.setItem;
          let fail = true;
          Storage.prototype.setItem = function (k, v) {
            if (fail && k === key && JSON.parse(v).fences.length) {
              fail = false;
              throw new Error('storage');
            }
            set.call(this, k, v);
          };
        },
        { id: skin.id, mode, town: street() },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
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
      } finally {
        gate.resolve();
      }
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const map = page.getByRole('group', { name: '小镇地图' });
      const save = button(page, '保存围栏');
      const stroke = async () => {
        await act('围栏');
        await expect(save).toBeDisabled();
        await expect(page.getByText(/· 0 段$/)).toBeVisible();
        await map.scrollIntoViewIfNeeded();
        const box = (await map.boundingBox())!;
        const scale = Number(await map.getAttribute('data-zoom'));
        for (const x of [720, 840]) {
          const px = box.x + box.width / 2 + (x - 780) * scale;
          const py = box.y + box.height / 2 + 48 * scale;
          if (mobile) await page.touchscreen.tap(px, py);
          else await page.mouse.click(px, py);
        }
        await expect(page.getByText(/· 5 段$/)).toBeVisible();
      };
      // The lower rail runs directly over the street, inside the road fill.
      const rail = () =>
        map
          .locator('canvas')
          .last()
          .evaluate((c: HTMLCanvasElement) =>
            Array.from(c.getContext('2d')!.getImageData(390, 261, 1, 1).data),
          );
      await stroke();
      const wood = await rail();
      await act('保存围栏');
      await expect(page.getByText(/未能保存/)).toBeVisible();
      await fit(page);
      await act('重新读取');
      await expect(map).toBeVisible();
      expect(await rail()).not.toEqual(wood);
      await stroke();
      if (!mobile) await save.hover();
      await save.focus();
      await expect(save).toBeFocused();
      if (mobile) await save.tap();
      else await page.keyboard.press('Enter');
      await expect(save).toBeDisabled();
      await fit(page);
      const check = async () => {
        await act('1 号 · 风车农场 · 麦麦');
        await expect(page.getByText(/面包工坊联动 3\/3/)).toBeVisible();
        expect(await rail()).toEqual(wood);
        const range = await map.locator('span[data-invalid]').first().boundingBox();
        const last = await button(page, '4 号 · 面包工坊').boundingBox();
        expect(Math.abs(range!.x + range!.width - last!.x - last!.width / 2)).toBeLessThan(1);
        await fit(page);
      };
      await act('建造');
      await check();
      if (process.env.TOWN_SCREENSHOTS && skin.id === 'moyu-island')
        await map.screenshot({
          path: process.env.TOWN_SCREENSHOTS + '/' + info.project.name + '-' + mode + '.png',
        });
      await act('独立窗口打开摸鱼小镇');
      await check();
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(page.getByText(/面包工坊联动 3\/3/)).toBeVisible();
      await act('关闭游戏窗口');
    });
  }
