import { expect, test, type WebSocketRoute } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { changeAppearance } from './undercover-fixture';

const roomId = 'x-abc123';
const initialMove = {
  player: 'red',
  from: { row: 6, col: 0 },
  to: { row: 5, col: 0 },
  number: 1,
  isHiddenPiece: true,
  pieceType: 'cannon',
};
const blackReply = {
  player: 'black',
  from: { row: 3, col: 0 },
  to: { row: 4, col: 0 },
  number: 2,
  isHiddenPiece: true,
  pieceType: 'horse',
};

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390])
      test.describe(`${skin.id} ${mode} ${width}`, () => {
        const mobile = width < 760;
        test.use({ hasTouch: mobile, reducedMotion: 'reduce', serviceWorkers: 'block' });
        test.setTimeout(60_000);

        test('象棋观战：快照、只读落点、增量、重入和关闭', async ({ page }) => {
          await page.setViewportSize({ width, height: 760 });
          await page.addInitScript(
            ({ skinId, mode }) => {
              localStorage.setItem('fish-island:skin', skinId);
              localStorage.setItem('fish-island:color-mode', mode);
              sessionStorage.setItem(
                `fish-island-next.session:${encodeURIComponent('https://api.yucoder.cn')}`,
                JSON.stringify({ name: 'synthetic-session', value: 'synthetic-value' }),
              );
            },
            { skinId: skin.id, mode },
          );
          await page.route('https://**/*', (route) => route.abort());
          await page.route('**/api/user/**', (route) =>
            route.fulfill({
              json: { code: 0, data: { id: '501', userName: '合成观众', userRole: 'user' } },
            }),
          );
          let socket!: WebSocketRoute;
          let connections = 0;
          const commands: { type: string; content: { roomId: string; requestId: string } }[] = [];
          await page.routeWebSocket(/\/ws\//, (route) => {
            socket = route;
            connections++;
            route.onMessage((raw) => {
              const frame = JSON.parse(String(raw));
              if (frame.data) commands.push(frame.data);
            });
          });
          const push = (type: string, data: object) => socket.send(JSON.stringify({ type, data }));
          const watch = () => commands.filter((command) => command.type === 'watchChess');
          const snapshot = (requestId: string, moves: readonly object[]) =>
            push('chessWatched', {
              roomId,
              requestId,
              gameType: 'hidden',
              red: { name: '合成红方' },
              black: { name: '合成黑方' },
              moves,
            });
          const activate = (element: ReturnType<typeof page.getByRole>) =>
            mobile ? element.tap() : element.click();
          const board = () => page.getByRole('group', { name: '中国象棋棋盘' });
          const square = (index: number) => board().locator(`[data-square="${index}"]`);

          await page.goto(`/game/chineseChess?roomId=${roomId}&mode=spectator`);
          await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
          await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
          await expect.poll(() => watch().length).toBe(1);
          await expect(page.getByText('正在加载观战棋谱…')).toBeVisible();
          push('chessWatchError', {
            roomId,
            requestId: watch()[0]!.content.requestId,
            message: '对局尚未开始，请稍后重试。',
          });
          await expect(page.getByRole('alert')).toContainText('对局尚未开始');
          await expect(page.getByRole('textbox', { name: '房间号' })).toHaveValue(roomId);
          await activate(page.getByRole('button', { name: '进入观战' }));
          await expect.poll(() => watch().length).toBe(2);
          snapshot(watch()[0]!.content.requestId, []);
          await expect(page.getByText('正在加载观战棋谱…')).toBeVisible();
          snapshot(watch()[1]!.content.requestId, [initialMove]);
          const players = page.getByRole('group', { name: '对局棋手' });
          await expect(players.getByText('合成红方', { exact: true })).toBeVisible();
          await expect(players.getByText('合成黑方', { exact: true })).toBeVisible();
          await expect(page.getByRole('region', { name: '公共聊天室' })).toBeVisible();
          await expect(square(45)).toHaveAccessibleName(/红方炮/);
          await expect(square(27)).toHaveAccessibleName(/黑方暗子/);
          await expect(square(27)).toHaveAttribute('aria-disabled', 'true');
          await square(27).scrollIntoViewIfNeeded();
          const place = (await square(27).boundingBox())!;
          if (mobile)
            await page.touchscreen.tap(place.x + place.width / 2, place.y + place.height / 2);
          else {
            await square(27).focus();
            await page.keyboard.press('Enter');
          }
          await expect(square(27)).toHaveAttribute('aria-pressed', 'false');
          expect(commands.some(({ type }) => type === 'moveChess')).toBe(false);
          push('chessWatchMove', { roomId, number: 2, move: blackReply });
          await expect(square(36)).toHaveAccessibleName(/黑方馬/);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);

          if (skin.id === 'wechat' && mode === 'light') {
            await changeAppearance(page, 'WPS 表格', 'dark');
            await expect(square(36)).toHaveAccessibleName(/黑方馬/);
            expect(connections).toBe(1);
          }
          const opener = page.getByRole('button', { name: '独立窗口打开中国象棋' });
          await activate(opener);
          const window = page.getByRole('dialog', { name: '中国象棋' });
          await expect(window.getByText('观战 · 房间 x-abc123')).toBeVisible();
          await expect(square(36)).toHaveAccessibleName(/黑方馬/);
          await activate(window.getByRole('button', { name: '关闭游戏窗口' }));
          await expect(square(36)).toHaveAccessibleName(/黑方馬/);
          expect(watch()).toHaveLength(2);

          push('chessWatchMove', { roomId, number: 4, move: { ...blackReply, number: 4 } });
          await expect(page.getByRole('alert')).toContainText('观战棋谱缺步');
          await activate(page.getByRole('button', { name: '重新观战' }));
          await expect.poll(() => watch().length).toBe(3);
          snapshot(watch()[2]!.content.requestId, [initialMove, blackReply]);
          await expect(
            page.getByRole('region', { name: '棋谱' }).getByRole('listitem'),
          ).toHaveCount(2);
          push('chessRoomClosed', { roomId });
          await expect(page.getByRole('alert')).toContainText('房间已关闭');
          await expect(square(36)).toHaveAccessibleName(/黑方馬/);
          await activate(page.getByRole('button', { name: '退出观战' }));
          await expect(page.getByRole('button', { name: '创建房间' })).toBeVisible();
          await expect
            .poll(() => commands.filter(({ type }) => type === 'leaveChessRoom').length)
            .toBeGreaterThanOrEqual(2);
        });
      });
