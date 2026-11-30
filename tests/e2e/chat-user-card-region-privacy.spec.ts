import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: region privacy takes precedence over chat snapshots`, async ({
      page,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      let hideRegion = true;
      await page.route('**/api/user/get/vo?*', (route) =>
        route.fulfill({
          json: {
            code: 0,
            data: { id: '456', userName: '合成岛友', mbti: 'INFP', hideRegion, region: '资料地区' },
          },
        }),
      );
      await page.route('**/api/follow/is-following?*', (route) =>
        route.fulfill({ json: { code: 0, data: false } }),
      );
      fixture.broadcast({
        id: '7001',
        content: '地区隐私验证',
        sender: { id: '456', name: '合成岛友', region: '消息地区' },
        timestamp: 1794441607001,
      });

      const mobile = page.viewportSize()!.width <= 760;
      const activate = (target: Locator) => (mobile ? target.tap() : target.click());
      const name = page.getByRole('button', { name: '查看合成岛友的用户卡片' });
      const card = page.getByRole('dialog', { name: '用户卡片', exact: true });
      const region = card
        .locator('dl > div')
        .filter({ has: page.getByText('地区', { exact: true }) })
        .locator('dd');
      await activate(name);
      await expect(region).toHaveText('该用户已隐藏地区');
      await region.scrollIntoViewIfNeeded();
      await expect(region).toBeInViewport({ ratio: 1 });
      const hiddenRegionLines = await region.evaluate((value) => {
        const range = document.createRange();
        range.selectNodeContents(value);
        return range.getClientRects().length;
      });
      expect(hiddenRegionLines).toBe(1);
      const mbtiBox = (await card.getByText('INFP', { exact: true }).boundingBox())!;
      const regionBox = (await region.boundingBox())!;
      expect(regionBox.y).toBeGreaterThanOrEqual(mbtiBox.y + mbtiBox.height);
      const scroll = card.getByRole('region', { name: '用户卡片内容' });
      expect(await scroll.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      if (skin.id === 'moyu-island' && mode === (mobile ? 'dark' : 'light')) {
        await page.screenshot({ path: info.outputPath('hidden-region.png') });
      }

      if (mobile) await card.getByRole('button', { name: '关闭用户卡片' }).tap();
      else await page.keyboard.press('Escape');
      await expect(name).toBeFocused();
      hideRegion = false;
      await activate(name);
      await expect(region).toHaveText('资料地区');
      expect(fixture.stats().connections).toBe(1);
    });
  }
