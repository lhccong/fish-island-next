import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { act, assertLayout, playPoint, setupGomoku } from './gomoku-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390]) {
      test(`${skin.id} ${mode} ${width}: undo and restart practice on the page and in the window`, async ({
        page,
      }, info) => {
        const f = await setupGomoku(page, skin.id, mode, width);
        const press = (target: Locator) => (width <= 760 ? target.tap() : target.click());
        const undo = page.getByRole('button', { name: '悔棋', exact: true });
        const restart = page.getByRole('button', { name: '重开', exact: true });
        const history = page.getByRole('region', { name: '对局棋谱' }).locator('li');
        await act(page, '创建联机房间', width);
        await expect(page.getByText('正在创建房间…', { exact: true })).toBeVisible();
        f.send('error', '合成建房失败，请重试');
        await expect(page.getByRole('alert')).toContainText('合成建房失败');
        await assertLayout(page, width);
        await act(page, '执黑先手', width);
        await expect(undo).toBeDisabled();
        await expect(page.getByText('尚未落子')).toBeVisible();
        await assertLayout(page, width);
        await playPoint(page, 7, 7, width);
        await expect(history).toHaveCount(2);
        await expect(undo).toBeEnabled();
        for (const action of [undo, restart]) {
          if (width > 760) await action.hover();
          await action.focus();
          await expect(action).toBeFocused();
          await expect(action).toHaveCSS('font-size', width <= 760 ? '14px' : '13px');
        }
        await page.screenshot({ path: info.outputPath('practice.png') });
        if (width > 760) await undo.press('Enter');
        else await undo.tap();
        await expect(history).toHaveCount(0);
        await expect(page.locator('[data-last="true"]')).toHaveCount(0);
        await expect(undo).toBeDisabled();
        await playPoint(page, 7, 7, width);
        await press(restart);
        await expect(page.getByText('尚未落子')).toBeVisible();
        await act(page, '结束练习', width);
        await act(page, '确认退出', width);

        await act(page, '执白后手', width);
        const center = page.locator('[data-point="7-7"]');
        await expect(center).toHaveAttribute('data-stone', 'black');
        await expect(undo).toBeDisabled();
        await playPoint(page, 8, 8, width);
        await expect(history).toHaveCount(3);
        await act(page, '独立窗口打开五子棋', width);
        const win = page.getByRole('dialog', { name: '五子棋', exact: true });
        await press(win.getByRole('button', { name: '悔棋', exact: true }));
        await expect(win.locator('[data-point="7-7"]')).toHaveAttribute('data-last', 'true');
        await expect(win.getByRole('button', { name: '悔棋', exact: true })).toBeDisabled();
        await press(win.locator('[data-point="8-8"]'));
        await press(win.getByRole('button', { name: '收起游戏窗口', exact: true }));
        await act(page, '继续五子棋', width);
        await expect(win.locator('[data-point="8-8"]')).toHaveAttribute('data-stone', 'white');
        await press(win.getByRole('button', { name: '重开', exact: true }));
        await expect(win.locator('[data-point="7-7"]')).toHaveAttribute('data-stone', 'black');
        await expect(win.locator('[data-stone="white"]')).toHaveCount(0);
        await assertLayout(page, width);
        await press(win.getByRole('button', { name: '关闭游戏窗口', exact: true }));
        await expect(history).toHaveCount(1);
        await expect(center).toHaveAttribute('data-last', 'true');
        await expect(page.getByText('轮到你落子')).toBeVisible();
        expect(f.sockets()).toBe(1);
        expect(f.commands.filter((c) => c.data?.type === 'moveChess')).toHaveLength(0);
      });
    }
