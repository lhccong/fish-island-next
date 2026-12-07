import { expect, test, type WebSocketRoute } from '@playwright/test';
import { changeAppearance } from './undercover-fixture';

test.use({ hasTouch: true, serviceWorkers: 'block' });
test.setTimeout(60_000);

for (const width of [1440, 375, 390])
  test(`${width}px 中国象棋联机邀请、着法校验和断线`, async ({ page }) => {
    await page.setViewportSize({ width, height: 850 });
    await page.addInitScript(() => {
      localStorage.setItem('fish-island:skin', 'wechat');
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: {
          writeText: async (value: string) => sessionStorage.setItem('synthetic-watch-link', value),
        },
      });
      sessionStorage.setItem(
        `fish-island-next.session:${encodeURIComponent('https://api.yucoder.cn')}`,
        JSON.stringify({ name: 'synthetic-session', value: 'synthetic-value' }),
      );
    });
    await page.route('https://**/*', (route) => route.abort());
    await page.route('**/api/user/**', (route) =>
      route.fulfill({
        json: { code: 0, data: { id: '101', userName: '合成棋手', userRole: 'user' } },
      }),
    );
    await page.route('**/api/chat/message/send', async (route) => {
      const { content, clientMessageId } = route.request().postDataJSON() as {
        content: string;
        clientMessageId: string;
      };
      await route.fulfill({
        json: {
          code: 0,
          data: {
            message: {
              id: clientMessageId,
              content,
              clientMessageId,
              sender: { id: '101', name: '合成棋手' },
              timestamp: 1796654000000,
            },
          },
        },
      });
    });
    let socket!: WebSocketRoute;
    let connections = 0;
    const commands: { data: { type: string; content: unknown } }[] = [];
    await page.routeWebSocket(/\/ws\//, (route) => {
      socket = route;
      connections++;
      route.onMessage((frame) => commands.push(JSON.parse(String(frame))));
    });
    const push = (type: string, data: unknown) => socket.send(JSON.stringify({ type, data }));
    const activate = async (element: ReturnType<typeof page.getByRole>) =>
      width < 760 ? element.tap() : element.click();
    await page.goto('/game/chineseChess?mode=online&roomId=123456');
    await expect
      .poll(() => commands.filter(({ data }) => data?.type === 'joinRoom'), { timeout: 20_000 })
      .toHaveLength(1);
    await expect(page.getByText('正在加入房间…')).toBeVisible();
    push('error', '房间不存在或已开始');
    await expect(page.getByRole('alert')).toContainText('房间不存在或已开始');
    await expect(page.getByRole('textbox', { name: '房间号' })).toHaveValue('123456');
    await activate(page.getByRole('combobox', { name: '房间玩法' }));
    await activate(page.getByRole('option', { name: '揭棋' }));
    await activate(page.getByRole('button', { name: '创建房间' }));
    await expect(page.getByText('正在创建房间…')).toBeVisible();
    await expect
      .poll(() => commands.find(({ data }) => data?.type === 'createChessRoom'))
      .toMatchObject({
        data: { content: { gameType: 'xiangqi', variant: 'hidden', spectatable: true } },
      });
    const roomId = 'x-987654';
    push('createChessRoom', { roomId, gameType: 'hidden' });
    await expect(page.getByText('等待好友加入…')).toBeVisible();
    await activate(page.getByRole('button', { name: '发送邀请' }));
    await expect(page.getByText('已发送到公共聊天室')).toBeVisible();
    await activate(page.getByRole('button', { name: '公共聊天', exact: true }));
    const draft = page.getByRole('textbox', { name: '公共聊天消息' });
    await draft.fill('合成棋局草稿');
    push('joinSuccess', { roomId, playerId: '202', gameType: 'hidden', yourColor: 'black' });
    await expect(page.getByText('房间 x-987654 · 你执红方')).toBeVisible();
    await activate(page.getByRole('button', { name: '复制观战链接' }));
    await expect(page.getByText('观战链接已复制')).toBeVisible();
    expect(await page.evaluate(() => sessionStorage.getItem('synthetic-watch-link'))).toContain(
      '/game/chineseChess?roomId=x-987654&mode=spectator',
    );
    const board = page.getByRole('group', { name: '中国象棋棋盘' });
    await activate(board.locator('[data-square="54"]'));
    await activate(board.locator('[data-square="45"]'));
    await expect
      .poll(() => commands.filter(({ data }) => data?.type === 'moveChess'))
      .toHaveLength(1);
    await expect(page.getByText('正在确认着法…')).toBeVisible();
    push('moveChess', {
      roomId,
      player: 'red',
      from: { row: 6, col: 0 },
      to: { row: 5, col: 0 },
      isHiddenPiece: true,
      pieceType: 'soldier',
      number: 1,
    });
    await expect(page.getByText('黑方走棋', { exact: true })).toBeVisible();
    push('moveChess', {
      roomId,
      player: 'black',
      from: { row: 3, col: 0 },
      to: { row: 4, col: 0 },
      isHiddenPiece: true,
      pieceType: 'horse',
      number: 2,
    });
    await expect(board.locator('[data-square="36"]')).toHaveAccessibleName(/黑方馬/);
    await changeAppearance(page, 'WPS 表格', 'dark');
    await expect(board.locator('[data-square="36"]')).toHaveAccessibleName(/黑方馬/);
    await expect(draft).toHaveValue('合成棋局草稿');
    expect(connections).toBe(1);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
      true,
    );
    await socket.close({ code: 1012, reason: 'synthetic disconnect' });
    await expect(page.getByRole('alert')).toContainText('连接已中断');
    await expect(board.locator('[data-square="54"]')).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByRole('region', { name: '棋谱' }).getByRole('listitem')).toHaveCount(2);
    await activate(page.getByRole('button', { name: '离开房间' }));
    await expect(page.getByRole('button', { name: '创建房间' })).toBeVisible();
  });
