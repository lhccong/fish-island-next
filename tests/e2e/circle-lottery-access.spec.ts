import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { noOverflow, setup } from './fish-circle-fixture';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} 非管理员仅永久会员可设赞助条件`, async ({ page, isMobile }, info) => {
      test.setTimeout(60000);
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { id: skin.id, mode },
      );
      await setup(page, false, { role: 'user', vip: true });
      const wait = Promise.withResolvers<void>();
      let checks = 0;
      await page.route('**/api/user/vip/check/permanent', async (route) => {
        expect(route.request().method()).toBe('GET');
        expect(route.request().headers()['test-session']).toBe('synthetic-value');
        checks++;
        if (checks === 1) {
          await wait.promise;
          return route.fulfill({ status: 503, json: {} });
        }
        return route.fulfill({ json: { code: 0, data: checks > 2 } });
      });
      const activate = (target: Locator) => (isMobile ? target.tap() : target.click());
      const more = page.getByRole('button', { name: '更多动态操作' });
      const open = async () => {
        await activate(more);
        await activate(page.getByRole('menuitem', { name: '发起抽奖' }));
      };
      const dialog = page.getByRole('dialog');
      const button = (name: string) => dialog.getByRole('button', { name });
      const amount = dialog.getByRole('textbox', { name: '最低累计赞助金额（元）' });
      const layout = async () => {
        await noOverflow(page);
        await expect(button('关闭抽奖')).toBeInViewport();
        const region = dialog.getByRole('region');
        expect(await region.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
          1,
        );
      };
      const hidden = async () => {
        await expect(button('核心岛民')).toHaveCount(0);
        await expect(dialog.getByText(/累计赞助/)).toHaveCount(0);
        await expect(amount).toHaveCount(0);
        await layout();
      };
      await open();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(dialog.getByRole('status')).toContainText('正在查询会员状态');
      await hidden();
      await activate(button('关注动态作者'));
      wait.resolve();
      await expect(dialog.getByRole('alert')).toHaveText('会员状态查询失败');
      await hidden();
      await expect(button('生成编号')).toBeEnabled();
      await activate(button('重试'));
      await expect(dialog.getByRole('alert')).toHaveCount(0);
      await expect(dialog.getByRole('status')).toHaveCount(0);
      await hidden();
      await expect(button('关注动态作者')).toHaveAttribute('aria-pressed', 'true');
      await activate(dialog.getByRole('combobox'));
      await activate(page.getByRole('option', { name: '3 级及以上', exact: true }));
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('monthly.png') });
      const regular = page.waitForRequest('**/moments/lottery/prepare');
      await activate(button('生成编号'));
      expect((await regular).postDataJSON()).toEqual({
        momentId: '1001',
        following: true,
        sponsor: false,
        minLevel: 3,
      });
      await activate(button('调整条件'));
      await hidden();
      expect(checks).toBe(2);
      await activate(button('关闭抽奖'));
      await expect(more).toBeFocused();
      await open();
      await activate(button('核心岛民'));
      await expect(amount).toHaveValue('9.9');
      await activate(amount);
      await amount.fill('15.60');
      await layout();
      const permanent = page.waitForRequest('**/moments/lottery/prepare');
      await activate(button('生成编号'));
      expect((await permanent).postDataJSON()).toMatchObject({
        sponsor: true,
        minSponsorAmount: '15.60',
      });
      await activate(button('调整条件'));
      await expect(amount).toHaveValue('15.60');
      expect(checks).toBe(3);
      await page.keyboard.press('Escape');
      await expect(more).toBeFocused();
    });
  }
}

test('普通动态作者未开会员也能直接发起无额外条件抽奖', async ({ page }) => {
  await setup(page, false, { role: 'user' });
  await page.route('**/api/user/vip/check/permanent', (route) =>
    route.fulfill({ json: { code: 0, data: false } }),
  );
  await page.getByRole('button', { name: '更多动态操作' }).click();
  const checked = page.waitForResponse('**/api/user/vip/check/permanent');
  await page.getByRole('menuitem', { name: '发起抽奖' }).click();
  await checked;
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('status')).toHaveCount(0);
  await expect(dialog.getByRole('button', { name: '核心岛民' })).toHaveCount(0);
  await dialog.getByRole('button', { name: '生成编号' }).click();
  await expect(dialog.getByRole('textbox', { name: '中奖号码' })).toBeVisible();
});
