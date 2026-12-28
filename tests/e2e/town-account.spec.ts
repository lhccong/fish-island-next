import { test, expect, type Locator } from '@playwright/test';
import { startTown, changeTown, roadLine, type Command } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 账号小镇、失败恢复与独立窗口', async ({ page }, info) => {
      test.setTimeout(75000);
      const mobile = info.project.name.startsWith('mobile');
      const activate = async (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => activate(button(page, name));
      const key = 'fish-island:town:v2:user:synthetic';
      await page.addInitScript(
        ({ skin, mode, key }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          if (localStorage.getItem(key) === null) localStorage.setItem(key, 'unchanged');
          for (const base of [location.origin, 'https://api.yucoder.cn'])
            sessionStorage.setItem(
              'fish-island-next.session:' + encodeURIComponent(base),
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
            );
        },
        { skin: skin.id, mode, key },
      );
      await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
      await page.route('https://**/*', (r) => r.abort());
      await page.route('**/api/**', (r) => r.fulfill({ json: { code: 0, data: [] } }));
      await page.route('**/api/user/get/login', (r) =>
        r.fulfill({
          json: { code: 0, data: { id: 'synthetic', userRole: 'user', userName: '测试岛民' } },
        }),
      );
      const petGate = Promise.withResolvers<void>();
      const petUrl = 'https://camp.test/wutiaowu.webp';
      let petState: 'failed' | 'ready' | 'empty' = 'failed';
      await page.route(petUrl, (route) =>
        route.fulfill({ path: 'tests/fixtures/pet/wutiaowu.webp' }),
      );
      await page.route('**/api/pet/my/get', async (route) => {
        if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204 });
        await petGate.promise;
        if (petState === 'failed') return route.fulfill({ status: 503 });
        const data = petState === 'empty' ? null : { petId: 7, name: '小雪', petUrl, level: 36 };
        await route.fulfill({ json: { code: 0, data } });
      });
      let state = startTown(Date.now() - 3600000);
      let failure = true;
      let refuse = true;
      const gate = Promise.withResolvers<void>();
      await page.route('**/api/game/town**', async (r) => {
        const req = r.request();
        if (req.method() === 'OPTIONS') return r.fulfill({ status: 204 });
        expect(req.headers()['synthetic-session']).toBe('synthetic');
        if (req.method() === 'GET') {
          await gate.promise;
          if (failure) return r.fulfill({ status: 503 });
        } else {
          expect(req.url()).toMatch(/\/command$/);
          const data = req.postDataJSON() as { version: number; command: Command };
          expect(Object.keys(data).sort()).toEqual(['command', 'version']);
          expect(data.version).toBe(state.version);
          if (refuse) {
            refuse = false;
            return r.fulfill({ json: { code: 50001 } });
          }
          state = changeTown(state, data.command, Date.now());
        }
        await r.fulfill({ json: { code: 0, data: { town: state, serverTime: Date.now() } } });
      });
      await page.goto('/game/town');
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible({ timeout: 15000 });
        await fit(page);
      } finally {
        gate.resolve();
      }
      await expect(page.getByText(/小镇加载失败/)).toBeVisible();
      await fit(page);
      failure = false;
      await act('重新读取');
      await expect(page.getByText(/自由小镇 · 3 人 · 账号存档/)).toBeVisible();
      await expect(page.getByText('铺位 0 / 2')).toBeVisible();
      await act('宠物');
      try {
        await expect(page.getByText('正在读取伙伴…')).toBeVisible();
      } finally {
        petGate.resolve();
      }
      await expect(page.getByText(/暂时无法读取伙伴/)).toBeVisible();
      await fit(page);
      petState = 'ready';
      await act('重试');
      await expect(page.getByText('小雪 Lv.1')).toBeVisible();
      const portrait = page.getByRole('img', { name: '小雪', exact: true });
      await expect(portrait).toHaveAttribute('data-layout', 'sheet');
      await expect(portrait).toHaveCSS('width', '72px');
      await expect(button(page, '培养小雪')).toBeDisabled();
      await fit(page);
      await activate(page.getByRole('button', { name: /^收取 / }));
      await expect(page.getByText(/未能确认保存结果/)).toBeVisible();
      expect(state.coins).toBe(320);
      await act('重新读取');
      await activate(page.getByRole('button', { name: /^收取 / }));
      await expect.poll(() => state.version).toBe(1);
      await act('风车农场');
      await activate(page.getByRole('group', { name: '小镇地图' }));
      await act('建造 100');
      await act('升级 220');
      await expect(page.getByText(/已解锁 3 个铺位/)).toBeVisible();
      const sprite = page.getByRole('group', { name: '小镇地图' }).locator('[data-action]');
      await expect(sprite).toHaveAttribute('data-action', 'idle');
      await expect(sprite).toHaveCSS('width', '20px');
      await expect(sprite.locator('img')).toHaveAttribute('src', petUrl);
      await fit(page);
      const site = state.sites[0]!;
      state.roads = roadLine({ x: site.x, y: site.y + 48 }, { x: site.x + 96, y: site.y + 48 });
      await act('独立窗口打开摸鱼小镇');
      await expect(page.getByText('铺位 1 / 3')).toBeVisible();
      await expect(sprite).toHaveAttribute('data-action', 'run');
      await expect(sprite).toHaveCSS('width', '21px');
      await act('宠物');
      await expect(portrait).toHaveAttribute('data-layout', 'sheet');
      await fit(page);
      await act('账本');
      await expect(page.getByText('小雪', { exact: true })).toBeVisible();
      await expect(page.getByText(/升级风车农场/)).toBeVisible();
      await act('关闭账本');
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(page.getByText('小雪 Lv.1')).toBeVisible();
      await act('关闭游戏窗口');
      petState = 'empty';
      await page.reload();
      await expect(page.getByText('铺位 1 / 3')).toBeVisible();
      await act('宠物');
      await expect(page.getByText('萝卜 Lv.1')).toBeVisible();
      await expect(page.getByRole('img', { name: '萝卜的图片暂不可用' })).toBeVisible();
      expect(state.version).toBe(3);
      expect(await page.evaluate((key) => localStorage.getItem(key), key)).toBe('unchanged');
      await fit(page);
    });
  }
