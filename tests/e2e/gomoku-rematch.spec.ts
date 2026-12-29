import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { act, assertLayout, playPoint, setupGomoku } from './gomoku-fixture';

const roomId = 'g-rematch';
const room = { roomId, round: 1, spectatable: true };
test.setTimeout(90000);
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390]) {
      test(`${skin.id} ${mode} ${width} rematch in place and in window`, async ({ page }, info) => {
        await page.clock.install();
        const f = await setupGomoku(page, skin.id, mode, width);
        const click = (name: string) => act(page, name, width);
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const update = (action: string, player: string, revision: number) =>
          f.send('chessRematch', { ...room, action, player, revision });
        const sent = () =>
          f.commands.filter((c) => c.data?.type === 'chessRematch').map((c) => c.data?.content);
        const check = async (name: string, b = button(name)) => {
          await expect(b).toBeEnabled();
          await b.scrollIntoViewIfNeeded();
          if (width > 760) await b.hover();
          await b.focus();
          await expect(b).toBeFocused();
          const box = (await b.boundingBox())!;
          expect(box.height).toBeGreaterThanOrEqual(width > 760 ? 32 : 44);
          expect(box.x + box.width).toBeLessThanOrEqual(width);
          await assertLayout(page, width);
        };
        await page.getByLabel('房间号', { exact: true }).fill(roomId);
        await click('加入房间');
        await expect(page.getByText('正在加入房间…')).toBeVisible();
        f.send('joinSuccess', { ...room, yourColor: 'white', playerId: '202' });
        await expect(page.getByText('尚未落子')).toBeVisible();
        for (let col = 0; col < 5; col++) {
          f.send('moveChess', { ...room, player: 'black', position: { row: 7, col } });
          await expect(page.locator(`[data-point="7-${col}"]`)).toHaveAttribute(
            'data-stone',
            'black',
          );
          if (col < 4) await playPoint(page, 8, col, width);
        }
        await check('邀请再战');
        await button('邀请再战').press('Enter');
        await expect(button('邀请中…')).toBeDisabled();
        await expect.poll(sent).toEqual([{ roomId, round: 1, revision: 0, action: 'invite' }]);
        await page.clock.fastForward(12500);
        await expect(page.getByRole('alert')).toContainText('再战请求超时');
        await check('邀请再战');
        await click('邀请再战');
        await expect.poll(() => sent().length).toBe(2);
        update('invite', 'white', 1);
        await expect(page.getByText('等待对方回应')).toBeVisible();
        await check('撤回邀请');
        await click('撤回邀请');
        await expect(button('撤回中…')).toBeDisabled();
        update('cancel', 'white', 2);
        await click('邀请再战');
        update('invite', 'white', 3);
        update('decline', 'black', 4);
        await expect(page.getByText('对方拒绝了再战邀请。')).toBeVisible();
        update('invite', 'black', 5);
        await check('拒绝');
        await check('接受再战');
        if (skin.id === 'wechat') await page.screenshot({ path: info.outputPath('incoming.png') });
        await click('拒绝');
        await expect(button('拒绝中…')).toBeDisabled();
        update('decline', 'white', 6);
        await expect(page.locator('[data-win="true"]')).toHaveCount(5);
        update('invite', 'black', 7);
        await click('独立窗口打开五子棋');
        const win = page.getByRole('dialog', { name: '五子棋', exact: true });
        await expect(win.getByText('对方邀请你再战')).toBeVisible();
        await click('收起游戏窗口');
        await click('继续五子棋');
        await expect(win.getByText('对方邀请你再战')).toBeVisible();
        const accept = win.getByRole('button', { name: '接受再战' });
        await check('接受再战', accept);
        if (width <= 760) await accept.tap();
        else await accept.click();
        await expect(win.getByRole('button', { name: '开局中…' })).toBeDisabled();
        await expect
          .poll(() => sent().at(-1))
          .toEqual({ roomId, round: 1, revision: 7, action: 'accept' });
        f.send('chessRematch', { roomId, round: 2, action: 'started' });
        await expect(win.getByText('尚未落子')).toBeVisible();
        await expect(win.getByText('轮到你落子', { exact: false })).toBeVisible();
        await expect(win.locator('[data-win="true"]')).toHaveCount(0);
        await expect(win.getByRole('region', { name: '房间信息' })).toContainText(roomId);
        const point = win.locator('[data-point="7-0"]');
        if (width <= 760) await point.tap();
        else await point.click();
        await expect(win.locator('[data-point="7-0"]')).toHaveAttribute('data-stone', 'black');
        await expect
          .poll(() => f.commands.filter((c) => c.data?.type === 'moveChess').at(-1)?.data?.content)
          .toMatchObject({ round: 2, player: 'black' });
        await assertLayout(page, width);
        expect(f.sockets()).toBe(1);
        expect(
          f.commands.filter((c) =>
            ['createChessRoom', 'leaveChessRoom', 'joinRoom'].includes(c.data?.type ?? ''),
          ),
        ).toHaveLength(1);
      });
    }
