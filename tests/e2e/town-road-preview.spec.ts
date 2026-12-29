import { test, expect, type Locator } from '@playwright/test';
import { startTown, changeTown, dock, type Command } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 自动补路、保留手绘与账号保存恢复', async ({ page }, info) => {
      test.setTimeout(90000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (l: Locator) => (mobile ? l.tap() : l.click());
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
      let writes = 0;
      let gridRoads = false;
      const layouts: Command[] = [];
      const saving = Promise.withResolvers<void>();
      let rejected: Command | undefined;
      const gate = Promise.withResolvers<void>();
      const save = Promise.withResolvers<void>();
      await page.route('**/api/game/town**', async (r) => {
        const req = r.request();
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204 });
        await gate.promise;
        if (req.method() === 'POST') {
          const data = req.postDataJSON() as { version: number; command: Command };
          expect(data.version).toBe(state.version);
          if (data.command.type === 'arrange') {
            expect(data.command.replaceRoads).toBe(true);
            expect(Object.keys(data.command).sort()).toEqual([
              'added',
              'positions',
              'replaceRoads',
              'type',
            ]);
            layouts.push(data.command);
            await saving.promise;
            if (layouts.length === 1) return r.fulfill({ json: { code: 50001 } });
          }
          if (data.command.type === 'roads') {
            expect(Object.keys(data.command).sort()).toEqual(['roads', 'type']);
            writes++;
            await save.promise;
            if (writes === 1) {
              rejected = data.command;
              return r.fulfill({ json: { code: 50001 } });
            }
            expect(data.command).toEqual(rejected);
          }
          state = changeTown(state, data.command, Date.now());
        }
        await r.fulfill({
          json: { code: 0, data: { town: state, gridRoads, serverTime: Date.now() } },
        });
      });
      const toggle = page.getByRole('switch', { name: '自动规划预览' });
      const map = page.getByRole('group', { name: '小镇地图' });
      const dots = map.getByRole('img', { name: /预览新增道路/ });
      const apply = button(page, '采用方案');
      const panel = page.getByRole('region', { name: '规划道路' });
      await page.goto('/game/town');
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible();
        await fit(page);
      } finally {
        gate.resolve();
      }
      const grid = map.locator('[data-build-grid]');
      await act('围栏');
      await expect(grid).toHaveAttribute('data-build-grid', 'fences');
      await act('道路');
      await expect(grid).toHaveAttribute('data-build-grid', 'tiles');
      await expect(toggle).not.toBeChecked();
      await tap(toggle);
      await expect(grid).toHaveCount(0);
      await expect(panel.getByText(/建好第一栋建筑/)).toBeVisible();
      await expect(apply).toBeDisabled();
      await fit(page);
      await act('建造');
      await act('风车农场');
      await tap(map);
      await act('建造 100');
      await act('转向 · 朝南');
      await expect(button(page, '转向 · 朝西')).toBeEnabled();
      expect(state.sites[0]?.facing).toBe(1);
      await act('道路');
      await expect(toggle).not.toBeChecked();
      const manual = async () => {
        await map.scrollIntoViewIfNeeded();
        const rect = (await map.boundingBox())!;
        const scale = Number(await map.getAttribute('data-zoom'));
        const x = rect.x + rect.width / 2 - 96 * scale,
          y = rect.y + rect.height / 2;
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await expect(panel.getByText(/点下一处延伸.*· 1 格/)).toBeVisible();
      };
      await manual();
      const initial = await map.getAttribute('data-camera');
      await toggle.focus();
      if (!mobile) await toggle.hover();
      await page.keyboard.press('Space');
      await expect(toggle).toBeChecked();
      await expect(panel.getByText(/接通 1 \/ 1 栋/)).toBeVisible();
      await expect(dots).toBeVisible();
      await expect(apply).toHaveCSS('height', mobile ? '44px' : '32px');
      await fit(page);
      await tap(map);
      await act('放大地图');
      await tap(toggle);
      await expect(map).toHaveAttribute('data-camera', initial!);
      await expect(dots).toHaveCount(0);
      await expect(panel.getByText(/点下一处延伸.*· 1 格/)).toBeVisible();
      await tap(toggle);
      await tap(apply);
      await expect(toggle).toBeFocused();
      await expect(toggle).not.toBeChecked();
      await act('撤销');
      await expect(panel.getByText(/点下一处延伸.*· 1 格/)).toBeVisible();
      await tap(toggle);
      await tap(apply);
      expect(writes).toBe(0);
      await act('保存道路');
      try {
        await expect(page.getByText('正在保存…')).toBeVisible();
        await expect(toggle).toBeDisabled();
      } finally {
        save.resolve();
      }
      await expect(page.getByText(/本次操作未保存/)).toBeVisible();
      await fit(page);
      expect(state.roads).toHaveLength(0);
      expect(writes).toBe(1);
      await expect(map).toHaveAttribute('data-camera', initial!);
      await expect(button(page, '保存道路')).toBeEnabled();
      await act('保存道路');
      await expect(button(page, '保存道路')).toBeDisabled();
      await expect.poll(() => state.roads.length).toBeGreaterThan(1);
      expect(state.roads).toContainEqual(dock);
      expect(state.roads).toContainEqual({ x: 684, y: 480 });
      expect(state.coins).toBe(220);
      const shop = state.sites[0]!;
      expect(state.roads).toContainEqual({ x: shop.x - 60, y: shop.y + 12 });
      expect(state.roads).not.toContainEqual({ x: shop.x - 36, y: shop.y + 12 });
      await page.reload();
      await act('独立窗口打开摸鱼小镇');
      await expect(map.locator('[data-facing="1"]')).toBeVisible();
      await act('道路');
      await tap(toggle);
      await expect(panel.getByText('所有建筑已连通码头。')).toBeVisible();
      await expect(apply).toBeDisabled();
      await fit(page);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(toggle).toBeChecked();
      await act('关闭游戏窗口');
      expect(writes).toBe(2);

      gridRoads = true;
      state = changeTown(
        startTown(Date.now()),
        { type: 'build', kind: 'farm', at: { x: 768, y: 468 } },
        Date.now(),
      );
      state = changeTown(
        state,
        { type: 'build', kind: 'bakery', at: { x: 768, y: 516 } },
        Date.now(),
      );
      state.scenery = [{ x: 876, y: 504, kind: 'oak' }];
      state.fences = [{ x: 600, y: 456, axis: 'x', style: 'wood' }];
      const original = structuredClone(state);
      await page.reload();
      await act('道路');
      await manual();
      await tap(toggle);
      const prompt = page.getByRole('dialog', { name: '是否一键编排？' });
      const confirm = prompt.getByRole('button', { name: '一键编排' });
      const store = button(page, '保存编排');
      await expect(prompt).toBeVisible();
      await expect(prompt).toContainText('景观和围栏保持原位');
      await expect(confirm).toHaveCSS('height', mobile ? '44px' : '32px');
      if (!mobile) await confirm.hover();
      await confirm.focus();
      await expect(confirm).toBeFocused();
      expect(
        await prompt.evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth + 1 &&
            el.getBoundingClientRect().right <= innerWidth + 1,
        ),
      ).toBe(true);
      if (skin.id === 'moyu-island') await page.screenshot({ path: info.outputPath('prompt.png') });
      await page.keyboard.press('Escape');
      await expect(toggle).toBeFocused();
      await expect(panel.getByText(/接通 1 \/ 2 栋/)).toBeVisible();
      await fit(page);
      await act('一键编排');
      await tap(confirm);
      await expect(store).toBeEnabled();
      await expect(panel.getByText(/编排预览 · 已接通 2 栋/)).toBeVisible();
      await expect(dots).toBeVisible();
      await fit(page);
      if (skin.id === 'moyu-island')
        await page.screenshot({ path: info.outputPath('road-preview.png') });
      await act('取消编排');
      await expect(panel.getByText(/点下一处延伸.*· 1 格/)).toBeVisible();
      expect(layouts).toHaveLength(0);
      await tap(toggle);
      await tap(confirm);
      await expect(store).toHaveCSS('height', mobile ? '44px' : '32px');
      await tap(store);
      try {
        await expect(page.getByText('正在保存…')).toBeVisible();
        await expect(store).toBeDisabled();
        await fit(page);
      } finally {
        saving.resolve();
      }
      await expect(page.getByText(/本次操作未保存/)).toBeVisible();
      expect(state).toEqual(original);
      await expect(store).toBeEnabled();
      await tap(store);
      await expect(page.getByText('建筑和道路已保存。')).toBeVisible();
      expect(layouts).toHaveLength(2);
      expect(layouts[1]).toEqual(layouts[0]);
      expect(state.version).toBe(original.version + 1);
      expect(state.sites).not.toEqual(original.sites);
      expect(state.scenery).toEqual(original.scenery);
      expect(state.fences).toEqual(original.fences);
      expect(state.roads).toContainEqual(dock);
      await page.reload();
      await act('道路');
      await tap(toggle);
      await expect(panel.getByText('所有建筑已连通码头。')).toBeVisible();
      await expect(prompt).toHaveCount(0);
      await fit(page);
    });
  }
