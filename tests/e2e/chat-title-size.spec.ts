import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

const legacyName = '闪耀永恒岛民';
const legacyUrl = `https://oss.cqbo.com/moyu/title/${encodeURIComponent(legacyName)}.png`;
const configuredUrl = `${legacyUrl}?version=2`;
const newUrl = 'https://titles.test/new.svg';
const failedUrl = 'https://titles.test/missing.svg';
const catalog = [
  { titleId: '31', name: legacyName, titleImg: configuredUrl },
  { titleId: '92', name: '新称号', titleImg: newUrl },
  { titleId: '93', name: '图片失效的称号', titleImg: failedUrl },
  { titleId: '94', name: '文字称号' },
];
const artwork = `<svg xmlns="http://www.w3.org/2000/svg" width="408" height="70"><rect width="408" height="70" rx="35" fill="#315bd6"/><text x="60" y="52" fill="white" font-size="49">${legacyName}</text></svg>`;

async function expectBadgeSize(badge: Locator, width: number, height: number) {
  await expect(badge).toBeVisible();
  const box = (await badge.boundingBox())!;
  expect(box.width).toBeCloseTo(width, 1);
  expect(box.height).toBeCloseTo(height, 1);
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: catalogue badges keep their layout`, async ({ page }, info) => {
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      const fixture = await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/user/title/catalog', (route) =>
          route.fulfill({ json: { code: 0, data: catalog } }),
        );
        await page.route(legacyUrl, (route) =>
          route.fulfill({ contentType: 'image/svg+xml', body: artwork }),
        );
        for (const url of [configuredUrl, newUrl])
          await page.route(url, async (route) => {
            await pending;
            await route.fulfill({ contentType: 'image/svg+xml', body: artwork });
          });
        await page.route(failedUrl, (route) => route.abort());
        await page.route('**/api/user/get/vo?*', (route) =>
          route.fulfill({
            json: {
              code: 0,
              data: {
                id: '456',
                userName: '合成岛友',
                titleId: '31',
                titleIdList: ['31', '92', '93', '94'],
              },
            },
          }),
        );
        await page.route('**/api/follow/is-following?*', (route) =>
          route.fulfill({ json: { code: 0, data: false } }),
        );
      });
      fixture.broadcast({
        id: '31',
        content: '合成徽章消息',
        sender: { id: '456', name: '合成岛友', titleId: '31' },
        timestamp: 1794441600000,
      });
      fixture.broadcast({
        id: '32',
        content: '合成等级消息',
        sender: { id: '457', name: '另一位岛友', titleId: '0', level: 3 },
        timestamp: 1794441600001,
      });
      const row = page.locator('[data-message-id="31"]');
      const author = row.getByRole('button', { name: '查看合成岛友的用户卡片' });
      const mobile = page.viewportSize()!.width <= 760;
      if (skin.id !== 'wps') {
        const badge = row.getByTitle(legacyName);
        await expect(badge.getByText('加载称号…')).toBeVisible();
        await expectBadgeSize(badge, 81.6, 14);
        await expectBadgeSize(
          page.locator('[data-message-id="32"]').getByTitle('水群达人'),
          61.2,
          11.05,
        );
      } else await expect(row.getByTitle(legacyName)).toHaveCount(0);

      if (mobile) await author.tap();
      else await author.click();
      const card = page.getByRole('dialog', { name: '用户卡片' });
      const badges = card.getByRole('list', { name: '称号' });
      await expect(badges.getByText('加载称号…')).toHaveCount(2);
      await expectBadgeSize(badges.getByTitle(legacyName), 81.6, 14);
      release();
      await expect(badges.getByText('加载称号…')).toHaveCount(0);
      await expect(badges.getByRole('img', { name: legacyName })).toHaveAttribute(
        'src',
        configuredUrl,
      );
      await expectBadgeSize(badges.getByTitle(legacyName), 81.6, 14);
      await expect(badges.getByRole('img', { name: '新称号' })).toHaveCSS('height', '14px');
      await expect(badges.getByText('图片失效的称号', { exact: true })).toBeVisible();
      await expect(badges.getByText('文字称号', { exact: true })).toBeVisible();
      expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const close = card.getByRole('button', { name: '关闭用户卡片' });
      if (mobile) await close.tap();
      else await close.click();
      await expect(author).toBeFocused();
      if (skin.id !== 'wps') {
        await expectBadgeSize(row.getByTitle(legacyName), 81.6, 14);
        if (skin.id === 'moyu-island') await row.screenshot({ path: info.outputPath('badge.png') });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
