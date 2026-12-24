import { test, expect, type Locator } from '@playwright/test';
import { startTown, changeTown, todayEvent, type Command } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(
      skin.id + ' ' + mode + ' 账号镇闻按服务端日期处理暴雨和失败重试',
      async ({ page }, info) => {
        const mobile = info.project.name.startsWith('mobile');
        const tap = (item: Locator) => (mobile ? item.tap() : item.click());
        const act = (name: string) => tap(button(page, name));
        await page.addInitScript(
          ({ skin, mode }) => {
            localStorage.setItem('fish-island:skin', skin);
            localStorage.setItem('fish-island:color-mode', mode);
            for (const base of [location.origin, 'https://api.yucoder.cn'])
              sessionStorage.setItem(
                'fish-island-next.session:' + encodeURIComponent(base),
                JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
              );
          },
          { skin: skin.id, mode },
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
        const ms = 86400000;
        const roads = [
          { x: 684, y: 528 },
          { x: 708, y: 528 },
          { x: 732, y: 528 },
        ];
        let state = changeTown(
          startTown(0),
          { type: 'build', kind: 'farm', at: { x: 680, y: 480 } },
          0,
        );
        state = changeTown(state, { type: 'roads', roads }, 0);
        state = changeTown(state, { type: 'resolveEvent', day: 0, id: 'coder', choice: 'lab' }, 0);
        state = changeTown(
          state,
          { type: 'resolveEvent', day: 5, id: 'tide', choice: 'keep' },
          5 * ms,
        );
        let day = 20000;
        while (day < 20010 && todayEvent(state, day) !== 'storm') day++;
        expect(todayEvent(state, day)).toBe('storm');
        let reject = true;
        const gate = Promise.withResolvers<void>();
        const save = Promise.withResolvers<void>();
        await page.route('**/api/game/town**', async (r) => {
          const req = r.request();
          if (req.method() === 'OPTIONS') return r.fulfill({ status: 204 });
          await gate.promise;
          if (req.method() === 'POST') {
            const data = req.postDataJSON() as { version: number; command: Command };
            expect(data).toEqual({
              version: 4,
              command: { type: 'resolveEvent', day, id: 'storm', choice: 'detour' },
            });
            await save.promise;
            if (reject) {
              reject = false;
              return r.fulfill({ json: { code: 50001 } });
            }
            state = changeTown(state, data.command, day * ms);
          }
          await r.fulfill({ json: { code: 0, data: { town: state, serverTime: day * ms } } });
        });
        await page.goto('/game/town');
        try {
          await expect(page.getByText('正在打开小镇…')).toBeVisible();
          await fit(page);
        } finally {
          gate.resolve();
        }
        await act('镇闻，有新事件');
        await expect(page.getByRole('heading', { name: '暴雨淹了路口' })).toBeVisible();
        await act('封闭一格道路至午夜');
        try {
          await expect(page.getByRole('dialog').getByText('正在保存…')).toBeVisible();
        } finally {
          save.resolve();
        }
        await expect(page.getByText(/未能确认保存结果/)).toBeVisible();
        await fit(page);
        expect(state.version).toBe(4);
        await act('重新读取');
        await act('镇闻，有新事件');
        await act('封闭一格道路至午夜');
        await expect(page.getByText(/今日已处理/)).toBeVisible();
        await act('关闭镇闻');
        const marker = page.getByRole('img', { name: '道路积水，午夜恢复' });
        await expect(marker).toBeVisible();
        expect(state.roads).toEqual(roads);
        expect(state.version).toBe(5);
        day++;
        await page.reload();
        await expect(button(page, '镇闻，有新事件')).toBeVisible();
        await expect(marker).toHaveCount(0);
        await fit(page);
      },
    );
  }
