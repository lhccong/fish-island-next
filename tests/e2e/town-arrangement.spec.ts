import { test, expect, type Locator } from '@playwright/test';
import { startTown, originalTown, changeTown, type Command } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 小镇整理、取消、原子保存和重试', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          for (const base of [location.origin, 'https://api.yucoder.cn'])
            sessionStorage.setItem(
              'fish-island-next.session:' + encodeURIComponent(base),
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
            );
        },
        { id: skin.id, mode },
      );
      await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
      await page.route('https://**/*', (r) => r.abort());
      await page.route('**/api/**', (r) => r.fulfill({ json: { code: 0, data: [] } }));
      await page.route('**/api/user/get/login', (r) =>
        r.fulfill({
          json: { code: 0, data: { id: 'synthetic', userRole: 'user', userName: '测试岛民' } },
        }),
      );
      await page.route('**/api/pet/my/get', (r) => r.fulfill({ json: { code: 0, data: null } }));
      let state = startTown(Date.now());
      const load = Promise.withResolvers<void>();
      const save = Promise.withResolvers<void>();
      const writes: Command[] = [];
      await page.route('**/api/game/town**', async (r) => {
        const req = r.request();
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204 });
        await load.promise;
        if (req.method() === 'POST') {
          const data = req.postDataJSON() as { version: number; command: Command };
          expect(data.version).toBe(state.version);
          expect(data.command.type).toBe('arrange');
          expect(Object.keys(data.command).sort()).toEqual(['added', 'positions', 'type']);
          writes.push(data.command);
          await save.promise;
          if (writes.length === 1) return r.fulfill({ json: { code: 50001 } });
          state = changeTown(state, data.command, Date.now());
        }
        await r.fulfill({
          json: { code: 0, data: { town: state, gridRoads: true, serverTime: Date.now() } },
        });
      });
      const arrange = button(page, '一键整理');
      const apply = button(page, '保存布局');
      const map = page.getByRole('group', { name: '小镇地图' });
      const shops = map.getByRole('button', { name: /号 ·/ });
      const positions = () =>
        shops.evaluateAll((items) =>
          items.map((el) => [el.getBoundingClientRect().x, el.getBoundingClientRect().y]),
        );
      await page.goto('/game/town');
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible({ timeout: 15000 });
        await fit(page);
      } finally {
        load.resolve();
      }
      await expect(arrange).toBeDisabled();
      await fit(page);
      state = originalTown(Date.now());
      state.roads = [{ x: 1068, y: 504 }];
      await page.reload();
      await expect(arrange).toBeEnabled();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(arrange).toHaveCSS('height', mobile ? '44px' : '32px');
      if (!mobile) await arrange.hover();
      await arrange.focus();
      await expect(arrange).toBeFocused();
      await fit(page);
      const before = await positions();
      if (skin.id === 'moyu-island') await page.screenshot({ path: info.outputPath('before.png') });
      await page.keyboard.press('Enter');
      await expect(apply).toBeEnabled();
      await expect(shops.first()).toBeDisabled();
      await expect(map.getByRole('img', { name: /预览新增道路/ })).toBeVisible();
      const preview = await positions();
      expect(preview).toHaveLength(9);
      for (const axis of [0, 1]) expect(new Set(preview.map((p) => p[axis])).size).toBe(3);
      await fit(page);
      if (skin.id === 'moyu-island')
        await page.screenshot({ path: info.outputPath('preview.png') });
      await page.keyboard.press('Escape');
      await expect(arrange).toBeFocused();
      expect(await positions()).toEqual(before);
      await tap(arrange);
      await act('取消');
      expect(writes).toHaveLength(0);
      await tap(arrange);
      await tap(apply);
      try {
        await expect(page.getByText('正在保存…')).toBeVisible();
        await expect(apply).toBeDisabled();
        await fit(page);
      } finally {
        save.resolve();
      }
      await expect(page.getByText(/本次操作未保存/)).toBeVisible();
      await expect(apply).toBeEnabled();
      expect(await positions()).toEqual(preview);
      await fit(page);
      await tap(apply);
      await expect(page.getByText(/建筑已对齐，布局已保存/)).toBeVisible();
      await expect(arrange).toBeFocused();
      expect(writes).toHaveLength(2);
      expect(writes[0]).toEqual(writes[1]);
      expect(state.version).toBe(1);
      expect(state.roads[0]).toEqual({ x: 1068, y: 504 });
      await fit(page);
      await page.reload();
      await act('独立窗口打开摸鱼小镇');
      await tap(arrange);
      await expect(page.getByText('建筑已对齐。')).toBeVisible();
      await fit(page);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(arrange).toBeEnabled();
      await act('关闭游戏窗口');
      expect(writes).toHaveLength(2);
    });
  }
