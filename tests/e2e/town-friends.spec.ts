import { test, expect, type Locator } from '@playwright/test';
import { startTown } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
const friend = (id: number) => ({ id: String(id), name: '岛民' + id, townName: '海风小镇' });
const layout = {
  schemaVersion: 1,
  buildings: [
    { x: 720, y: 480, kind: 'farm', facing: 2 },
    { x: 820, y: 490, kind: 'cafe' },
  ],
  scenery: [
    { kind: 'oak', x: 660, y: 420 },
    { kind: 'lake', x: 620, y: 598 },
  ],
  roads: [{ x: 732, y: 432 }],
  fences: [{ x: 720, y: 600, axis: 'x', style: 'wood' }],
};

async function fitsDialog(dialog: Locator) {
  expect(
    await dialog.evaluate((el) => {
      const bounds = el.getBoundingClientRect();
      return (
        bounds.left >= 0 &&
        bounds.right <= innerWidth &&
        bounds.top >= 0 &&
        bounds.bottom <= innerHeight &&
        el.clientHeight >= el.scrollHeight - 1 &&
        [el, ...el.querySelectorAll('li,button,[role=region]')].every(
          (node) => node.scrollWidth <= node.clientWidth + 1,
        )
      );
    }),
  ).toBe(true);
}
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 小镇好友与只读拜访', async ({ page }, info) => {
      test.setTimeout(65000);
      const mobile = info.project.name.startsWith('mobile');
      const press = (el: Locator) => (mobile ? el.tap() : el.click());
      const act = (name: string) => press(button(page, name));
      const dialog = page
        .getByRole('dialog')
        .filter({ has: page.getByRole('heading', { name: /小镇好友|岛民/ }) })
        .last();
      const screenshot = async (name: string) => {
        if (process.env.TOWN_SCREENSHOTS && skin.id === 'moyu-island')
          await page.screenshot({
            path:
              process.env.TOWN_SCREENSHOTS +
              '/' +
              info.project.name +
              '-' +
              mode +
              '-' +
              name +
              '.png',
          });
      };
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
      await page.routeWebSocket(/\/ws\//, (s) => s.onMessage(() => {}));
      await page.route('https://**/*', (r) => r.abort());
      const listGate = Promise.withResolvers<void>(),
        visitGate = Promise.withResolvers<void>();
      let state = 'failed',
        secondFailed = true,
        visits = 0,
        commands = 0,
        lists = 0;
      await page.route('**/api/**', async (route) => {
        const req = route.request();
        if (req.method() === 'OPTIONS') return route.fulfill({ status: 204 });
        const { pathname, searchParams } = new URL(req.url());
        const reply = (data: unknown) => route.fulfill({ json: { code: 0, data } });
        if (pathname.endsWith('/user/get/login'))
          return reply({ id: 'synthetic', userRole: 'user', userName: '本岛' });
        if (pathname.endsWith('/game/town'))
          return reply({ town: startTown(Date.now()), serverTime: Date.now() });
        if (pathname.endsWith('/game/town/command')) commands++;
        if (pathname.endsWith('/game/town/friends')) {
          lists++;
          await listGate.promise;
          if (state === 'failed') return route.fulfill({ status: 503 });
          if (state === 'empty') return reply({ items: [], hasMore: false });
          if (searchParams.get('page') === '1')
            return reply({
              items: Array.from({ length: 20 }, (_, i) => friend(i + 1)),
              hasMore: true,
            });
          if (secondFailed) {
            secondFailed = false;
            return route.fulfill({ status: 503 });
          }
          return reply({ items: [friend(20), friend(21)], hasMore: false });
        }
        if (pathname.endsWith('/game/town/visit')) {
          visits++;
          await visitGate.promise;
          if (visits === 1) return route.fulfill({ json: { code: 40400 } });
          const empty = searchParams.get('friendId') === '1';
          return reply({
            townName: '海风小镇',
            layout: empty
              ? { schemaVersion: 1, buildings: [], roads: [], fences: [], scenery: [] }
              : layout,
          });
        }
        return reply([]);
      });
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(button(page, '打开摸鱼小镇').locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /town\/cover.png/,
      );
      await act('独立窗口打开摸鱼小镇');
      await expect(button(page, '好友')).toBeVisible({ timeout: 20000 });
      expect(lists).toBe(0);
      await act('好友');
      try {
        await expect(dialog.getByText('正在加载好友…')).toBeVisible();
        await fitsDialog(dialog);
      } finally {
        listGate.resolve();
      }
      await expect(dialog.getByRole('alert')).toBeVisible();
      await fitsDialog(dialog);
      state = 'empty';
      await act('重试');
      await expect(dialog.getByText(/还没有可拜访/)).toBeVisible();
      await fitsDialog(dialog);
      await act('关闭好友列表');
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await act('关闭游戏窗口');
      await act('打开摸鱼小镇');
      await expect(button(page, '好友')).toBeVisible();
      await fit(page);
      await screenshot('home');
      await act('风车农场');
      state = 'ready';
      await act('好友');
      const area = dialog.getByRole('region', { name: '小镇好友列表' });
      const first = button(page, '拜访岛民1');
      await expect(first).toBeVisible();
      await first.focus();
      await expect(first).toHaveCSS('height', mobile ? '44px' : '32px');
      await fitsDialog(dialog);
      const track = area.locator('..').locator('[data-orientation=vertical]');
      const box = (await area.boundingBox())!;
      expect(
        await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, box.x + 60, box.y + 340, 0, -210);
      } else {
        await first.hover();
        await expect(track).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 200);
      }
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await screenshot('list');
      await area.press('End');
      await expect(button(page, '重试好友')).toBeVisible();
      await act('重试好友');
      await expect(dialog.getByText('已全部加载')).toBeVisible();
      await expect(area.getByRole('listitem')).toHaveCount(21);
      const last = button(page, '拜访岛民21');
      await last.focus();
      await expect(last).toBeInViewport();
      const top = await area.evaluate((el) => el.scrollTop);
      const loaded = lists;
      await press(last);
      try {
        await expect(dialog.getByText('正在拜访…')).toBeVisible();
        await fitsDialog(dialog);
      } finally {
        visitGate.resolve();
      }
      await expect(dialog.getByRole('alert')).toBeVisible();
      await fitsDialog(dialog);
      await act('重试拜访');
      const map = page.getByRole('group', { name: '好友小镇地图' });
      await expect(map.getByRole('img', { name: '风车农场' })).toBeInViewport();
      await expect(map.locator('[data-facing="2"]')).toHaveCount(1);
      await expect(map.getByRole('button')).toHaveCount(0);
      await fitsDialog(dialog);
      await screenshot('visit');
      const scale = await map.getAttribute('data-zoom');
      await act('放大地图');
      await expect(map).not.toHaveAttribute('data-zoom', scale!);
      const pos = await map.getAttribute('data-camera');
      if (mobile) {
        const rect = (await map.boundingBox())!;
        await swipe(page, rect.x + 145, rect.y + 130, 80, 50);
      } else await map.press('ArrowRight');
      await expect(map).not.toHaveAttribute('data-camera', pos!);
      await act('回到镇中心');
      await expect(map).toHaveAttribute('data-zoom', scale!);
      await act('返回好友列表');
      await expect(last).toBeFocused();
      expect(await area.evaluate((el) => el.scrollTop)).toBeCloseTo(top, 0);
      expect(lists).toBe(loaded);
      await area.press('Home');
      await press(first);
      await expect(dialog.getByText('好友还没开始布置小镇')).toBeVisible();
      await fitsDialog(dialog);
      await page.keyboard.press('Escape');
      await expect(button(page, '好友')).toBeFocused();
      await expect(button(page, '建造 100')).toBeVisible();
      await act('独立窗口打开摸鱼小镇');
      await act('好友');
      await act('拜访岛民2');
      await expect(map).toBeVisible();
      await fitsDialog(dialog);
      await act('返回我的小镇');
      await act('关闭游戏窗口');
      expect(commands).toBe(0);
    });
  }
