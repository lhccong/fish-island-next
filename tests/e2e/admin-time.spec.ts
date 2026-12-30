import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { adminMenu, setupAdmin } from './admin-fixture';

const times = ['2026-05-08 13:50:20', '2026-12-29 15:01:46'];

async function checkTimes(container: Locator) {
  const values = container.locator('time');
  await expect(values).toHaveText(times);
  expect(
    await values.evaluateAll((nodes) =>
      nodes.every(
        (node) =>
          Array.from(node.children).every((part) => part.getClientRects().length === 1) &&
          node.parentElement!.scrollWidth <= node.parentElement!.clientWidth,
      ),
    ),
  ).toBe(true);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} 管理记录与举报详情显示北京时间`, async ({ page, isMobile }, info) => {
      test.setTimeout(90000);
      const state = await setupAdmin(page, skin.id, mode);
      const press = (button: Locator) => (isMobile ? button.tap() : button.click());
      const table = page.getByRole('table', { name: '管理记录' });
      await page.goto('/admin/user', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      for (const [section, label] of Object.entries({
        user: '用户管理',
        title: '称号管理',
        word: '词库管理',
        report: '举报管理',
      })) {
        if (label !== '用户管理') await adminMenu(page, label);
        await expect(table).toHaveAttribute('data-section', section);
        await expect(table.locator('[data-admin-record]')).toHaveCount(1);
        if (label === '举报管理') {
          await expect(table.locator('[data-label="处理时间"]')).toHaveText('—');
          state.reportHandled = true;
        } else await checkTimes(table);
        const refresh = page.getByRole('button', { name: '刷新', exact: true });
        state.phase = 'error';
        const gate = Promise.withResolvers<void>();
        state.listGate = gate.promise;
        await press(refresh);
        try {
          await expect(table.getByRole('status')).toHaveText('正在加载管理列表…');
        } finally {
          gate.resolve();
          state.listGate = undefined;
        }
        await expect(table.getByRole('alert')).toContainText('503');
        state.phase = 'empty';
        await press(table.getByRole('button', { name: '重试' }));
        await expect(table.getByText(/暂无记录/)).toBeVisible();
        state.phase = 'success';
        await press(refresh);
        await checkTimes(table);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
        if (label === '用户管理') {
          await table
            .locator('time')
            .first()
            .evaluate((el) => el.scrollIntoView({ block: 'center', inline: 'center' }));
          await page.screenshot({ path: info.outputPath('dates.png'), scale: 'css' });
        }
      }
      const details = table.getByRole('button', { name: '详情', exact: true });
      await press(details);
      const dialog = page.getByRole('dialog', { name: '举报详情' });
      await checkTimes(dialog);
      await dialog.locator('time').last().scrollIntoViewIfNeeded();
      await expect(dialog.locator('time').last()).toBeInViewport();
      if (isMobile) await dialog.getByRole('button', { name: '关闭举报详情' }).tap();
      else await page.keyboard.press('Escape');
      await expect(dialog).toBeHidden();
      await expect(details).toBeFocused();
    });
  }
