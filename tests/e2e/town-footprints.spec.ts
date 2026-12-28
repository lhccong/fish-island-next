import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 树木、房屋与路格贴边摆放', async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const act = (name: string) =>
        mobile ? button(page, name).tap() : button(page, name).click();
      const map = page.getByRole('group', { name: '小镇地图' });
      const key = 'fish-island:town:v2:guest';
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skin: skin.id, mode },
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
        await expect(page.getByText('正在打开小镇…')).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(map).toBeVisible();
      await expect(map.getByRole('button', { name: /号 ·/ })).toHaveCount(0);
      const point = async (x: number, y: number) => {
        await map.scrollIntoViewIfNeeded();
        const b = (await map.boundingBox())!;
        const zoom = Number(await map.getAttribute('data-zoom'));
        const px = b.x + b.width / 2 + (x - 780) * zoom;
        const py = b.y + b.height / 2 + (y - 480) * zoom;
        if (mobile) await page.touchscreen.tap(px, py);
        else await page.mouse.click(px, py);
      };
      await act('景观');
      await act('橡树');
      await point(735, 451);
      await point(731, 477);
      await expect(button(page, '橡树 2')).toBeVisible();
      await act('建造');
      await act('风车农场');
      await point(744, 468);
      await expect(button(page, '建造 100')).toBeDisabled();
      await expect(page.getByText(/这里有景观/)).toBeVisible();
      const ground = button(page, '选择建造位置');
      await ground.press('ArrowRight');
      await expect(button(page, '建造 100')).toBeEnabled();
      await act('建造 100');
      await act('道路');
      const scale = Number(await map.getAttribute('data-zoom'));
      for (const [name, size] of [
        ['橡树 1', 24],
        ['1 号 · 风车农场 · 麦麦', 48],
      ] as const) {
        const box = (await button(page, name).boundingBox())!;
        expect(Math.abs(box.width - size * scale)).toBeLessThan(0.1);
        expect(Math.abs(box.height - size * scale)).toBeLessThan(0.1);
      }
      await point(708, 504);
      await point(804, 504);
      await expect(page.getByText(/· 5 格$/)).toBeVisible();
      if (process.env.TOWN_SCREENSHOTS && skin.id === 'moyu-island')
        await map.screenshot({
          path: process.env.TOWN_SCREENSHOTS + '/grid-' + info.project.name + '-' + mode + '.png',
        });
      await point(780, 480);
      await expect(map.getByText(/离建筑太近/)).toBeVisible();
      await act('保存道路');
      await expect(button(page, '保存道路')).toBeDisabled();
      await fit(page);
      await act('独立窗口打开摸鱼小镇');
      await expect(button(page, '橡树 2')).toBeVisible();
      await act('道路');
      await expect(page.getByText(/· 5 格$/)).toBeVisible();
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(page.getByText(/· 5 格$/)).toBeVisible();
      await act('关闭游戏窗口');
      const saved = await page.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!) as { scenery: unknown[]; sites: unknown[] },
        key,
      );
      expect(saved.scenery).toEqual([
        { kind: 'oak', x: 732, y: 456 },
        { kind: 'oak', x: 732, y: 480 },
      ]);
      expect(saved.sites[0]).toMatchObject({ x: 768, y: 468 });
    });
  }
