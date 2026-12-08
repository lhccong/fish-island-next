import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';
import { assertLegacyLayout } from './admin-layout-assertions';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: hides accounts in user results`, async ({ page, isMobile }, info) => {
      const state = await setupAdmin(page, skin.id, mode);
      const loading = Promise.withResolvers<void>();
      await page.route('**/api/user/list/page', async (route) => {
        await loading.promise;
        await route.fallback();
      });
      const press = (button: Locator) => (isMobile ? button.tap() : button.click());
      const table = page.getByRole('table', { name: '管理记录', exact: true });
      const checkResults = async () => {
        await expect(table.getByRole('columnheader', { name: '账号', exact: true })).toHaveCount(0);
        await expect(table.locator('[data-label="账号"]')).toHaveCount(0);
        await expect(table.getByText('synthetic-account', { exact: true })).toHaveCount(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      };

      try {
        await page.goto('/admin/user', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
        await expect(table.getByRole('status')).toHaveText('正在加载管理列表…');
        await checkResults();
      } finally {
        loading.resolve();
      }

      state.phase = 'empty';
      const refresh = page.getByRole('button', { name: '刷新', exact: true });
      await press(refresh);
      await expect(table.getByText(/暂无记录/)).toBeVisible();
      await checkResults();

      state.phase = 'error';
      await press(refresh);
      await expect(table.getByRole('alert')).toContainText('503');
      await checkResults();

      state.phase = 'success';
      await press(table.getByRole('button', { name: '重试', exact: true }));
      await expect(table.getByText('合成用户', { exact: true })).toBeVisible();
      await checkResults();
      await assertLegacyLayout(page, '/admin/user', isMobile);
      await table.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('user-results.png') });

      const query = page.getByRole('form', { name: '管理查询' });
      await query.getByRole('textbox', { name: '账号', exact: true }).fill('synthetic-account');
      await press(query.getByRole('button', { name: '查询', exact: true }));
      await expect.poll(() => state.requests.at(-1)?.body.userAccount).toBe('synthetic-account');
      await expect(table.getByText('合成用户', { exact: true })).toBeVisible();

      const edit = table.getByRole('button', { name: '修改', exact: true });
      await press(edit);
      const dialog = page.getByRole('dialog', { name: '修改用户' });
      const account = dialog.getByRole('textbox', { name: '账号', exact: true });
      await expect(account).toHaveValue('synthetic-account');
      await expect(account).toBeDisabled();
      await press(dialog.getByRole('button', { name: '关闭修改用户', exact: true }));
      await expect(dialog).toHaveCount(0);
      await checkResults();
    });
  }
}
