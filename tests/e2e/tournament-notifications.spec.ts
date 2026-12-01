import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { noOverflow, setup } from './fish-circle-fixture';

const results = [
  '「测试挑战者」在武道大会中向你发起挑战。你守擂失利，排名从第2名下降一位。',
  '「测试挑战者」在武道大会中向你发起挑战。你守擂成功，保住了第1名。',
];

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: defender can read both tournament outcomes`, async ({
      page,
    }, info) => {
      await page.addInitScript(
        ({ skinId, colorMode }) => {
          localStorage.setItem('fish-island:skin', skinId);
          localStorage.setItem('fish-island:color-mode', colorMode);
        },
        { skinId: skin.id, colorMode: mode },
      );
      await setup(page);
      const readIds = new Set<string>();
      await page.route('**/api/event_remind/**', (route) => {
        const url = route.request().url();
        if (url.endsWith('/count'))
          return route.fulfill({ json: { code: 0, data: results.length - readIds.size } });
        if (url.endsWith('/batch/read')) {
          for (const id of route.request().postDataJSON().ids) readIds.add(String(id));
          return route.fulfill({ json: { code: 0, data: true } });
        }
        return route.fulfill({
          json: {
            code: 0,
            data: {
              total: results.length,
              records: results.map((sourceContent, index) => ({
                id: String(801 + index),
                sourceType: 0,
                sourceId: '-1',
                senderId: '-1',
                action: 'tournament_challenge',
                state: readIds.has(String(801 + index)) ? 1 : 0,
                sourceContent,
              })),
            },
          },
        });
      });

      const bell = page.getByRole('button', { name: '消息通知', exact: true });
      const panel = page.getByRole('dialog', { name: '全部互动消息', exact: true });
      const detail = page.getByRole('region', { name: '通知详情', exact: true });
      const back = detail.getByRole('button', { name: '返回鱼小圈' });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);

      for (const [index, content] of results.entries()) {
        await bell.click();
        await expect(bell.getByLabel(`${results.length - index} 条未读通知`)).toBeVisible();
        const row = panel.getByRole('button').filter({ hasText: content });
        await expect(row).toHaveAttribute('data-unread', 'true');
        await noOverflow(page);
        if (info.project.use.hasTouch) await row.tap();
        else await row.click();
        await expect(detail.getByText(content, { exact: true })).toBeVisible();
        await expect(detail.getByText('此类消息的关联详情尚未迁移。')).toHaveCount(0);
        await expect(back).toBeFocused();
        await noOverflow(page);
        await back.click();
        await expect(bell).toBeFocused();
        await expect
          .poll(() => [...readIds])
          .toEqual(results.slice(0, index + 1).map((_, i) => String(801 + i)));
      }
      await expect(bell.locator('[aria-label$="条未读通知"]')).toHaveCount(0);
    });
  }
