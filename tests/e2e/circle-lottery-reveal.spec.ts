import { expect, test } from '@playwright/test';
import { setup } from './fish-circle-fixture';

test('单人和全员中奖时滚动停在第一名，不重复列出其他人', async ({ page }) => {
  const state = await setup(page);
  const dialog = page.getByRole('dialog');
  const more = page.getByRole('button', { name: '更多动态操作' });
  for (const numbers of [[1], [2, 3, 1]]) {
    state.lotterySize = numbers.length;
    await more.click();
    await page.getByRole('menuitem', { name: '发起抽奖' }).click();
    await dialog.getByRole('button', { name: '生成编号' }).click();
    await dialog.getByRole('textbox', { name: '中奖号码' }).fill(numbers.join(' '));
    await dialog.getByRole('button', { name: `开奖（${numbers.length} 人）` }).click();
    const roll = dialog.getByRole('status', { name: '正在滚动参与名单' });
    const landing = await roll.evaluate(
      (el) =>
        new Promise<string | null>((resolve) => {
          el.addEventListener(
            'animationend',
            () => {
              const box = el.getBoundingClientRect();
              const center = box.top + box.height / 2;
              const stopped = Array.from(el.querySelectorAll('strong')).find((item) => {
                const rect = item.getBoundingClientRect();
                return Math.abs(rect.top + rect.height / 2 - center) < 1;
              });
              resolve(stopped?.textContent ?? null);
            },
            { once: true },
          );
        }),
    );
    expect(landing).toBe(`${numbers[0]} 号`);
    await expect(dialog.getByRole('listitem')).toHaveCount(numbers.length);
    await expect(dialog.getByRole('list', { name: '其他参与者' })).toHaveCount(0);
    await dialog.getByRole('button', { name: '完成' }).click();
  }
  expect(state.actions.filter((v) => v === 'lottery/start')).toHaveLength(2);
});

test('滚动期间关闭弹窗只发布一次，不重复开奖', async ({ page }) => {
  const state = await setup(page);
  await page.getByRole('button', { name: '更多动态操作' }).click();
  await page.getByRole('menuitem', { name: '发起抽奖' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '生成编号' }).click();
  await dialog.getByRole('textbox', { name: '中奖号码' }).fill('7');
  await dialog.getByRole('button', { name: '开奖（1 人）' }).click();
  await expect(dialog.getByRole('button', { name: '跳过动画' })).toBeVisible();
  await dialog.getByRole('button', { name: '关闭抽奖' }).click();
  await expect(dialog).toHaveCount(0);
  await expect(page.getByText('抽奖条件：点赞本条动态（作者除外），无额外条件')).toBeVisible();
  expect(state.actions.filter((v) => v === 'lottery/start')).toHaveLength(1);
});
