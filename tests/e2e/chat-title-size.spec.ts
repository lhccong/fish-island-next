import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

const girlName = '美少女战士';
const rabbitName = '小兔总';
const configuredUrl = 'https://titles.test/girl.svg';
const rabbitUrl = 'https://titles.test/rabbit.svg';
const failedUrl = 'https://titles.test/missing.svg';
const catalog = [
  { titleId: '39', name: girlName, titleImg: configuredUrl },
  { titleId: '42', name: rabbitName, titleImg: rabbitUrl },
  { titleId: '93', name: '图片失效的称号', titleImg: failedUrl },
  { titleId: '94', name: '文字称号' },
];
const artwork =
  '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="140"><rect width="720" height="140" rx="70" fill="#315bd6"/></svg>';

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
        await page.route('https://oss.yucoder.cn/moyu/title/39.png', (route) =>
          route.fulfill({ contentType: 'image/svg+xml', body: artwork }),
        );
        for (const url of [configuredUrl, rabbitUrl])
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
                titleId: '39',
                titleIdList: ['39', '42', '93', '94'],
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
        sender: { id: '456', name: '合成岛友', titleId: '39' },
        timestamp: 1794441600000,
      });
      fixture.broadcast({
        id: '32',
        content: '合成等级消息',
        sender: { id: '457', name: '另一位岛友', titleId: '0', level: 3 },
        timestamp: 1794441600001,
      });
      fixture.broadcast({
        id: '33',
        content: '同尺寸徽章消息',
        sender: { id: '458', name: '合成岛友', titleId: '42' },
        timestamp: 1794441600002,
      });
      const row = page.locator('[data-message-id="31"]');
      const author = row.getByRole('button', { name: '查看合成岛友的用户卡片' });
      const mobile = page.viewportSize()!.width <= 760;
      if (skin.id !== 'wps') {
        const badge = row.getByTitle(girlName);
        await expect(badge.getByText('加载称号…')).toBeVisible();
        await expectBadgeSize(badge, 72, 14);
        await expectBadgeSize(
          page.locator('[data-message-id="32"]').getByTitle('水群达人'),
          61.2,
          11.05,
        );
      } else await expect(row.getByTitle(girlName)).toHaveCount(0);

      if (mobile) await author.tap();
      else await author.click();
      const card = page.getByRole('dialog', { name: '用户卡片' });
      const badges = card.getByRole('list', { name: '称号' });
      await expect(badges.getByText('加载称号…')).toHaveCount(2);
      await expectBadgeSize(badges.getByTitle(girlName), 72, 14);
      release();
      await expect(badges.getByText('加载称号…')).toHaveCount(0);
      await expect(badges.getByRole('img', { name: girlName })).toHaveAttribute(
        'src',
        configuredUrl,
      );
      await expectBadgeSize(badges.getByTitle(girlName), 72, 14);
      await expectBadgeSize(badges.getByTitle(rabbitName), 72, 14);
      await expect(badges.getByText('图片失效的称号', { exact: true })).toBeVisible();
      await expect(badges.getByText('文字称号', { exact: true })).toBeVisible();
      expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      const close = card.getByRole('button', { name: '关闭用户卡片' });
      if (mobile) await close.tap();
      else await close.click();
      await expect(author).toBeFocused();
      if (skin.id !== 'wps') {
        const rabbitRow = page.locator('[data-message-id="33"]');
        for (const [message, title] of [
          [row, girlName],
          [rabbitRow, rabbitName],
        ] as const) {
          const badge = message.getByTitle(title);
          await expectBadgeSize(badge.getByRole('img'), 72, 14);
          const name = message.getByRole('button', { name: '查看合成岛友的用户卡片' });
          const gap =
            (await badge.boundingBox())!.x -
            (await name.boundingBox())!.x -
            (await name.boundingBox())!.width;
          expect(gap).toBeCloseTo(8, 1);
        }
        if (skin.id === 'moyu-island') await row.screenshot({ path: info.outputPath('badge.png') });
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
