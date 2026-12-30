import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { solve, startRound } from '../../src/domain/huarong';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block', reducedMotion: 'reduce' });
const ticket = { seed: 1, roundId: '12345678-1234-1234-1234-123456789abc' };
function classicSolution() {
  const path = solve(startRound('classic').board);
  let current = path.next();
  while (!current.done) current = path.next();
  return current.value;
}
const solution = classicSolution();
const games = [
  ['2048', '2048'],
  ['snake', '贪吃蛇'],
  ['huarong', '摸鱼华容道'],
  ['matchThree', '海岛消消乐'],
] as const;

async function setup(page: Page, skin: string, mode: string) {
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
    { skin, mode },
  );
  await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
  await page.route('https://**/*', (route) => route.abort());
  await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
  await page.route('**/api/user/get/login', (route) =>
    route.fulfill({
      json: { code: 0, data: { id: 'synthetic', userName: '测试岛民', userRole: 'user' } },
    }),
  );
}

async function fits(view: Locator, mobile: boolean) {
  await expect(view).toBeVisible();
  expect(
    await view.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.left >= 0 &&
        rect.right <= innerWidth + 1 &&
        el.scrollWidth <= el.clientWidth + 1 &&
        document.documentElement.scrollWidth <= innerWidth &&
        rect.bottom <= innerHeight + 1
      );
    }),
  ).toBe(true);
  expect(
    await view.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 分游戏排行榜与冲榜', async ({ page }, info) => {
      test.setTimeout(150000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (el: Locator) => (mobile ? el.tap() : el.click());
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const dialog = page.getByRole('dialog', { name: /排行榜$|冲榜$/ });
      const view = dialog.getByRole('region', { name: '排行榜名单' });
      const play = dialog.getByRole('region', { name: '冲榜对局' });
      await setup(page, skin.id, mode);
      let phase = 'loading';
      const gate = Promise.withResolvers<void>();
      let gameId: string = '2048';
      let fail = true;
      const rows = Array.from({ length: 50 }, (_, i) => ({
        place: i + 1,
        nickname: '岛民' + (i + 1),
        mine: i === 3,
        score: String(500 - i),
      }));
      await page.route('**/api/ranking/game/**', async (r) => {
        const path = new URL(r.request().url()).pathname.split('/game/')[1];
        if (path === gameId + '/start') return r.fulfill({ json: { code: 0, data: ticket } });
        if (path === gameId + '/finish') {
          const payload = r.request().postDataJSON();
          expect(Object.keys(payload).sort()).toEqual(['moves', 'roundId']);
          expect(payload.roundId).toBe(ticket.roundId);
          if (gameId === '2048') {
            expect(payload.moves).toBe('ur');
            if (fail) {
              fail = false;
              return r.abort();
            }
          } else if (gameId === 'matchThree') expect(payload.moves).toBe('qrkl');
          else if (gameId === 'huarong') expect(payload.moves).toHaveLength(232);
          else expect(payload.moves).toMatch(/^r{5,11}$/);
          return r.fulfill({
            json: {
              code: 0,
              data:
                gameId === '2048' ? 4 : gameId === 'snake' ? 10 : gameId === 'huarong' ? 116 : 600,
            },
          });
        }
        expect(path).toBe(gameId);
        if (phase === 'loading') await gate.promise;
        if (phase === 'error') return r.abort();
        return r.fulfill({ json: { code: 0, data: phase === 'empty' ? [] : rows } });
      });
      for (const [id, title] of games) {
        gameId = id;
        if (id === '2048') await page.goto('/game/2048');
        else {
          await tap(page.getByRole('link', { name: '返回游戏' }));
          await tap(button('打开' + title));
        }
        const launch = button(title + '排行榜');
        await tap(launch);
        if (id === '2048') {
          await expect(dialog.getByText('正在读取排行榜…')).toBeVisible();
          await fits(view, mobile);
          phase = 'error';
          gate.resolve();
          await expect(dialog.getByRole('alert')).toBeVisible();
          phase = 'empty';
          await tap(button('重试'));
          await expect(dialog.getByText('暂无上榜成绩')).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(launch).toBeFocused();
          phase = 'ready';
          await tap(launch);
        }
        await expect(dialog.getByText('岛民4（我）')).toBeVisible();
        await fits(view, mobile);
        if (id === '2048') {
          if (skin.id === 'moyu-island')
            await dialog.screenshot({ path: info.outputPath('standings.png'), scale: 'css' });
          await scroll(page, view, mobile);
        }
        await tap(button('开始冲榜'));
        await expect(button('结算上榜')).toBeDisabled();
        await expect(play.locator('section')).toBeVisible();
        await fits(play, mobile);
        if (skin.id === 'moyu-island')
          await dialog.screenshot({ path: info.outputPath(id + '.png'), scale: 'css' });
        if (id === '2048') {
          await tap(dialog.getByRole('button', { name: '向上移动' }));
          await tap(dialog.getByRole('button', { name: '向右移动' }));
        } else if (id === 'snake') await tap(dialog.getByRole('button', { name: '开始游戏' }));
        else if (id === 'matchThree') {
          const cells = play.getByRole('group', { name: '海岛消消乐棋盘' }).getByRole('button');
          for (const n of [26, 27, 20, 21]) await tap(cells.nth(n));
        } else {
          await tap(play.getByRole('button', { name: /^贝壳丙/ }));
          await expect(play.getByText('1 步', { exact: true })).toBeVisible();
          const pieces = play.getByRole('group', { name: '摸鱼华容道棋盘' }).getByRole('button');
          const arrows = {
            '-4': 'ArrowUp',
            '4': 'ArrowDown',
            '-1': 'ArrowLeft',
            '1': 'ArrowRight',
          };
          for (const m of solution.slice(1)) await pieces.nth(m.piece).press(arrows[m.direction]);
          await expect(play.getByText('116 步', { exact: true })).toBeVisible();
        }
        await tap(button('结算上榜'));
        if (id === '2048') await tap(button('重试结算'));
        await expect(dialog.getByText(/已核验/)).toBeVisible();
        await tap(button('关闭排行榜'));
        await tap(button('独立窗口打开' + title));
        const win = page.getByRole('dialog', { name: title, exact: true });
        await tap(win.getByRole('button', { name: title + '排行榜' }));
        await expect(dialog.getByText('岛民4（我）')).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(win).toBeVisible();
        await tap(button('收起游戏窗口'));
        await tap(button('继续' + title));
        await tap(button('关闭游戏窗口'));
      }
    });
  }

async function scroll(page: Page, view: Locator, mobile: boolean) {
  const box = (await view.boundingBox())!;
  const rail = view.locator('..').locator('[data-orientation="vertical"]');
  if (mobile) {
    await expect(rail).toHaveCSS('visibility', 'hidden');
    await swipe(page, box.x + 120, box.y + 210, 0, -135);
  } else {
    await view.hover();
    await expect(rail).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 220);
  }
  await expect.poll(() => view.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await view.focus();
  for (const [key, n] of [
    ['End', 50],
    ['Home', 1],
  ] as const) {
    await expect(async () => {
      await view.press(key);
      await expect(view.getByText('岛民' + n, { exact: true })).toBeInViewport({
        timeout: 1000,
        ratio: 1,
      });
    }).toPass({ timeout: 8000 });
  }
}
