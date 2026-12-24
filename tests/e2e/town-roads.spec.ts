import { test, expect, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 手动铺路和拆路', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      const map = page.getByRole('group', { name: '小镇地图' });
      const key = 'fish-island:town:v2:guest';
      const saved = () =>
        page.evaluate(
          (k) => JSON.parse(localStorage.getItem(k)!).roads as { x: number; y: number }[],
          key,
        );
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { id: skin.id, mode },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      await page.goto('/game/town');
      await act('道路');
      const count = (n: number) => page.getByText(new RegExp('· ' + n + ' 格$'));
      await expect(count(0)).toBeVisible();
      await expect(button(page, '保存道路')).toBeDisabled();
      await fit(page);
      const pos = async (dx: number, dy: number) => {
        const b = (await map.boundingBox())!,
          s = Number(await map.getAttribute('data-zoom'));
        return { x: b.x + b.width / 2 + dx * s, y: b.y + b.height / 2 + dy * s };
      };
      async function point(dx: number, dy: number) {
        const { x, y } = await pos(dx, dy);
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
      }
      async function stroke() {
        const a = await pos(-96, 0),
          b = await pos(96, 0);
        if (mobile) await swipe(page, a.x, a.y, b.x - a.x, b.y - a.y);
        else {
          await page.mouse.move(a.x, a.y);
          await page.mouse.down();
          await page.mouse.move(b.x, b.y, { steps: 8 });
          await page.mouse.up();
        }
      }
      const center = await map.getAttribute('data-camera');
      if (mobile) {
        const cdp = await page.context().newCDPSession(page);
        const { x, y } = await pos(0, 0);
        const touches = (n: number) => [
          { id: 1, x: x - n, y },
          { id: 2, x: x + n, y },
        ];
        const zoom = await map.getAttribute('data-zoom');
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: touches(30),
        });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(46) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
        await expect(map).not.toHaveAttribute('data-zoom', zoom!);
        await expect(count(0)).toBeVisible();
        await act('回到镇中心');
      }
      await stroke();
      await expect(count(9)).toBeVisible();
      await expect(map).toHaveAttribute('data-camera', center!);
      await point(96, 72);
      await expect(count(12)).toBeVisible();
      await point(96, 72);
      await point(0, 0);
      await point(0, -72);
      await expect(count(15)).toBeVisible();
      await act('擦除');
      await point(-48, 0);
      await expect(count(14)).toBeVisible();
      await act('撤销');
      await expect(count(15)).toBeVisible();
      await act('平移');
      await stroke();
      await expect(map).not.toHaveAttribute('data-camera', center!);
      await act('回到镇中心');
      await act('建造');
      await act('道路');
      await expect(count(15)).toBeVisible();
      await act('保存道路');
      await expect(button(page, '保存道路')).toBeDisabled();
      const first = await saved();
      expect(first).toHaveLength(15);
      await act('建造');
      await act('风车农场');
      await point(0, 0);
      await expect(page.getByText(/这里有道路/)).toBeVisible();
      await point(-72, -48);
      await act('建造 100');
      expect(await saved()).toEqual(first);
      await page.reload();
      await act('道路');
      await expect(count(15)).toBeVisible();
      await point(-72, -48);
      await expect(map.getByText(/离建筑太近/)).toBeVisible();
      await act('擦除');
      await stroke();
      await expect(count(6)).toBeVisible();
      await act('重置');
      await expect(count(15)).toBeVisible();
      await act('放大地图');
      const ground = button(page, '选择道路位置');
      await ground.focus();
      await page.keyboard.press('Enter');
      await expect(count(14)).toBeVisible();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Space');
      await expect(count(13)).toBeVisible();
      await act('保存道路');
      await fit(page);
      await act('独立窗口打开摸鱼小镇');
      await act('道路');
      await expect(count(13)).toBeVisible();
      await fit(page);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(count(13)).toBeVisible();
      await act('关闭游戏窗口');
    });
  }
