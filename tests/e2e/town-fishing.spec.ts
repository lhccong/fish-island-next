import { test, expect, type Locator } from '@playwright/test';
import { startTown, changeTown, type Command } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 海钓、断钩、鱼篓和图鉴', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          for (const origin of [location.origin, 'https://api.yucoder.cn'])
            sessionStorage.setItem(
              'fish-island-next.session:' + encodeURIComponent(origin),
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
      await page.route('https://oss.yucoder.cn/moyu/pet/luobo.webp', (r) =>
        r.fulfill({ path: 'tests/fixtures/pet/luobo.webp' }),
      );
      const midnight = Date.UTC(2026, 11, 24, 16);
      let now = midnight - 60000;
      const skew = 5 * 3600000;
      await page.clock.setFixedTime(now + skew);
      let state = startTown(now);
      state.fishing.casts = 8;
      state.fishing.lastCastAt = now;
      const gate = Promise.withResolvers<void>();
      let reject = true;
      await page.route('**/api/game/town**', async (route) => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204 });
        if (req.method() === 'POST') {
          const { version, command } = req.postDataJSON() as { version: number; command: Command };
          expect(version).toBe(state.version);
          if (command.type === 'cast') await gate.promise;
          if (command.type === 'sellFish' && reject) {
            reject = false;
            return route.fulfill({ status: 503 });
          }
          state = changeTown(state, command, now, () => 0);
          if (command.type === 'sellFish') state.salePoints = 2;
        }
        await route.fulfill({ json: { code: 0, data: { town: state, serverTime: now } } });
      });
      const angler = '渔夫阿海，开始钓鱼';
      const area = page.getByRole('region', { name: '钓鱼台内容' });
      const dialog = page.getByRole('dialog', { name: '阿海的钓鱼台' });
      async function open() {
        await act('去码头');
        await expect(button(page, angler)).toBeFocused();
        await expect(button(page, angler)).toBeInViewport();
        await act(angler);
        await expect(dialog).toBeVisible();
      }
      async function fits() {
        expect(
          await dialog.evaluate((el) =>
            [el, ...el.querySelectorAll('[role=region],[role=region] div,nav,button')]
              .filter((node) => node.clientWidth > 0 && node.scrollWidth > node.clientWidth + 1)
              .map((n) => n.className),
          ),
        ).toEqual([]);
        await expect(button(page, '关闭钓鱼台')).toBeInViewport();
      }
      await page.goto('/game/town');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await open();
      await expect(area.getByText('今日剩余 2 / 10 次')).toBeVisible();
      await act('鱼篓');
      await expect(area.getByText(/鱼篓空空/)).toBeVisible();
      await fits();
      await act('图鉴');
      await expect(area.getByText('未钓获')).toHaveCount(10);
      await expect(area.getByText('沙丁鱼')).toBeInViewport();
      expect(
        await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      const track = area.locator('..').locator('[data-orientation=vertical]');
      const box = (await area.boundingBox())!;
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, box.x + 80, box.y + box.height - 40, 0, -100);
      } else {
        await area.hover();
        await expect(track).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 100);
      }
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await area.focus();
      await page.keyboard.press('End');
      await expect(area.getByText('旗鱼')).toBeInViewport();
      await fits();
      await page.keyboard.press('Escape');
      await expect(button(page, angler)).toBeFocused();
      await fit(page);
      await act(angler);
      const cast = button(page, '抛竿');
      await expect(cast).toHaveCSS('height', mobile ? '44px' : '32px');
      if (!mobile) await cast.hover();
      await tap(cast);
      try {
        await expect(area.getByText('正在抛竿…')).toBeVisible();
        await fits();
      } finally {
        gate.resolve();
      }
      const hold = button(page, '按住收线');
      await expect(hold).toBeFocused();
      await expect(page.getByRole('progressbar', { name: '收线进度' })).toHaveAttribute(
        'aria-valuenow',
        '0',
      );
      await fits();
      const measure = page.getByRole('meter', { name: '鱼线拉力' });
      await page.keyboard.down('Space');
      await expect(button(page, '鱼篓')).toBeDisabled();
      await expect(area.getByText(/断钩了/)).toBeVisible();
      await page.keyboard.up('Space');
      expect(state.fishing.basket).toHaveLength(0);
      await expect(area.getByText('今日剩余 1 / 10 次')).toBeVisible();
      await expect(area.getByText('北京时间零点重置次数', { exact: true })).toBeVisible();
      await expect(cast).toBeEnabled();
      await fits();
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('recast.png') });
      await act('抛竿');
      await expect(hold).toBeFocused();
      const cdp = await page.context().newCDPSession(page);
      const bounds = (await hold.boundingBox())!;
      const point = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
      if (!mobile) await page.mouse.move(point.x, point.y);
      async function press(down: boolean) {
        if (mobile)
          await cdp.send('Input.dispatchTouchEvent', {
            type: down ? 'touchStart' : 'touchEnd',
            touchPoints: down ? [point] : [],
          });
        else if (down) await page.mouse.down();
        else await page.mouse.up();
      }
      let down = false;
      for (let i = 0; i < 120 && (await measure.isVisible()); i++) {
        const force = Number(
          await measure.evaluateAll((els) => els[0]?.getAttribute('aria-valuenow')),
        );
        if ((!down && force < 44) || (down && force > 62)) {
          down = !down;
          await press(down);
        }
        await page.waitForTimeout(80);
      }
      if (down) await press(false);
      await cdp.detach();
      await expect(area.getByText(/首次钓获/)).toBeVisible();
      expect(state.version).toBe(4);
      await expect(area.getByText('今日次数已用完')).toBeVisible();
      await expect(area.getByText('6 金币 + 2 积分')).toBeVisible();
      await expect(cast).toBeDisabled();
      await fits();
      await act('鱼篓');
      const sale = '出售沙丁鱼，6 金币 + 2 积分';
      await act(sale);
      await expect(page.getByText(/未能确认保存结果/)).toBeVisible();
      await fit(page);
      await act('重新读取');
      await open();
      await expect(area.getByText('今日剩余 0 / 10 次')).toBeVisible();
      await expect(cast).toBeDisabled();
      await act('鱼篓');
      await expect(button(page, sale)).toBeEnabled();
      await act(sale);
      await expect(area.getByText('已售出沙丁鱼，获得 6 金币 + 2 积分')).toBeVisible();
      await expect(area.getByText('326 金币')).toBeVisible();
      await expect(area.getByText(/鱼篓空空/)).toBeVisible();
      expect(state.ledger[0]).toMatchObject({ label: '出售沙丁鱼', amount: 6 });
      await act('关闭钓鱼台');
      await act('独立窗口打开摸鱼小镇');
      await open();
      await expect(cast).toBeDisabled();
      now = midnight;
      await page.clock.setFixedTime(now + skew);
      await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
      await expect(area.getByText('今日剩余 10 / 10 次')).toBeVisible();
      await expect(cast).toBeEnabled();
      await act('图鉴');
      await expect(area.getByText('已收集 1 / 10')).toBeVisible();
      await expect(area.getByText('最重 60 克')).toBeVisible();
      await fits();
      await act('钓鱼');
      await tap(cast);
      await expect(hold).toBeFocused();
      expect(state.fishing.casts).toBe(1);
      await act('关闭钓鱼台');
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await act('关闭游戏窗口');
    });
  }
