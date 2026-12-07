import { expect, test } from '@playwright/test';

test.use({ serviceWorkers: 'block' });

test('本机存档缺失、损坏及写入失败时仍可游玩和重开', async ({ page }) => {
  const gameKey = 'fish-island:2048';
  const board = page.getByRole('group', { name: '2048 棋盘' });
  const tiles = board.getByText(/^第 \d+ 行第 \d+ 列，/);
  await page.route('https://**/*', (route) => route.abort());
  await page.route('**/api/**', (route) => route.abort());
  await page.goto('/game/2048', { waitUntil: 'domcontentloaded' });
  await expect(board.locator('[data-level]')).toHaveCount(2);
  await page.evaluate((key) => {
    localStorage.setItem('bestScore', '360');
    localStorage.setItem(key, '{incomplete');
  }, gameKey);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await expect(page.getByText('存档无法恢复，已开启新一局。')).toBeVisible();
  await expect(page.getByText('360', { exact: true })).toBeVisible();

  await page.evaluate((key) => {
    const write = Storage.prototype.setItem;
    Storage.prototype.setItem = function (name, value) {
      if (name === key) throw new DOMException('Quota', 'QuotaExceededError');
      write.call(this, name, value);
    };
  }, gameKey);
  await board.press('ArrowRight');
  await board.press('ArrowLeft');
  const played = await tiles.allTextContents();
  const notice = page.getByText('本机存档不可用，仍可继续当前对局。');
  await expect(notice).toBeVisible();
  await page.getByRole('button', { name: '独立窗口打开2048', exact: true }).click();
  const window = page.getByRole('dialog', { name: '2048', exact: true });
  await expect(window).toBeVisible();
  await expect(notice).toBeVisible();
  expect(await tiles.allTextContents()).toEqual(played);

  const restart = window.getByRole('button', { name: '重新开始' });
  const confirm = page.getByRole('dialog', { name: '重新开始？' });
  await restart.click();
  await expect(confirm).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(confirm).toBeHidden();
  await expect(restart).toBeFocused();
  expect(await tiles.allTextContents()).toEqual(played);
  await restart.click();
  await confirm.getByRole('button', { name: '重新开始' }).click();
  await expect(board.locator('[data-level]')).toHaveCount(2);
  await expect(window.getByText('360', { exact: true })).toBeVisible();
});
