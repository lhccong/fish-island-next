import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { expectNoPageOverflow, setupChatMenu } from './chat-menu-fixture';
import { scrollChatUp } from './chat-scroll-actions';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    test(`${skin.id} ${mode}: loaded avatars survive scrolling back on a slow network`, async ({
      page,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const url = 'https://avatar.test/portrait.svg?v=1';
      let offline = false;
      let revisitRequests = 0;
      let release!: () => void;
      const held = new Promise<void>((resolve) => {
        release = resolve;
      });
      try {
        await page.route('https://avatar.test/**', async (route) => {
          const src = route.request().url();
          if (src === url) {
            if (offline) {
              revisitRequests++;
              return route.abort();
            }
            await held;
          }
          if (src.endsWith('broken')) return route.fulfill({ status: 503 });
          await route.fulfill({
            contentType: 'image/svg+xml',
            headers: { 'cache-control': 'no-store' },
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><circle cx="40" cy="40" r="36" fill="teal"/></svg>',
          });
        });
        const push = (id: number, avatar: string | null) =>
          fixture.broadcast({
            id: String(id),
            sender: { id: '456', name: '合成岛友', avatar },
            timestamp: 1794441600000 + id,
            content: `头像测试 ${id}`,
          });
        const avatar = (id: number) =>
          page.locator(`[data-message-id="${id}"] [data-message-avatar]`);
        const image = avatar(1).locator('img');
        const scroll = page.getByRole('region', { name: '群聊消息区', exact: true });
        push(1, url);
        push(2, null);
        push(3, 'https://avatar.test/broken');
        push(4, url);
        await expect(avatar(2)).toHaveText('合');
        await expect(avatar(3)).toHaveText('合');
        await expect(image).toHaveJSProperty('complete', false);
        await expect(avatar(1).getByRole('status')).toHaveText('加载');
        await page.screenshot({ path: info.outputPath('avatar-pending.png') });
        const initial = await avatar(1).boundingBox();
        release();
        await expect(image).toHaveJSProperty('naturalWidth', 80);
        await expect(image).toBeVisible();
        await expect(avatar(4).locator('img')).toBeVisible();
        await expect(image).toHaveAttribute('referrerpolicy', 'no-referrer');
        expect(await avatar(1).boundingBox()).toEqual(initial);
        // A cold load may be restarted while Virtuoso measures its first batch of rows.
        // Block the URL only after both avatars have actually appeared.
        offline = true;
        for (let id = 5; id < 80; id++) push(id, null);
        push(80, 'https://avatar.test/portrait.svg?v=2');
        await expect(avatar(80)).toBeInViewport();
        await expect(avatar(80).locator('img')).toHaveJSProperty('naturalWidth', 80);
        await expect(avatar(1)).toHaveCount(0);
        const session = await page.context().newCDPSession(page);
        await session.send('Network.clearBrowserCache');
        await session.send('HeapProfiler.collectGarbage');
        await session.detach();
        await scrollChatUp(page, scroll);
        await scroll.evaluate((element) => element.scrollTo(0, 0));
        await expect(avatar(1)).toBeInViewport();
        await expect(image).toBeVisible();
        await expect(avatar(4).locator('img')).toBeVisible();
        await expect(image).toHaveJSProperty('naturalWidth', 80);
        expect(revisitRequests).toBe(0);
        await expectNoPageOverflow(page);
        expect(await scroll.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath('avatar-revisit.png') });
        if (page.viewportSize()!.width <= 760) await avatar(1).tap();
        else {
          await avatar(1).hover();
          await avatar(1).focus();
          await avatar(1).press('Enter');
        }
        await expect(page.getByRole('textbox', { name: '消息草稿' })).toContainText('@合成岛友');
        expect(fixture.stats()).toMatchObject({ connections: 1, historyRequests: 1 });
      } finally {
        release();
        fixture.dispose();
      }
    });
