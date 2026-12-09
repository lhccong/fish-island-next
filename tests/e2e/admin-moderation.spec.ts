import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';
import { noOverflow } from './fish-circle-fixture';

const longId = '9223372036854775807';
const restrictedUsers = Array.from({ length: 21 }, (_, index) => ({
  id: String(index + 101),
  name: index === 0 ? '禁言岛友' : `岛友 ${index + 1}`,
  avatar: index === 0 ? 'https://circle.test/avatar.svg' : null,
}));
test.setTimeout(90_000);

function blockUnmockedExternalRequests(page: Page) {
  return page.route(
    (url) => url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
    (route) => route.abort(),
  );
}

for (const { id: skin } of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin} ${mode} moderation menu, scroll and release`, async ({ page }) => {
      await blockUnmockedExternalRequests(page);
      await setupAdmin(page, skin, mode);
      await page.route('https://circle.test/avatar.svg', (route) =>
        route.fulfill({
          contentType: 'image/svg+xml',
          body: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="24" fill="#f5dbc4"/></svg>',
        }),
      );
      const mobile = (page.viewportSize()?.width ?? 1280) <= 760;
      const press = (locator: Locator) => (mobile ? locator.tap() : locator.click());
      let initialFailure = true;
      let nextFailure = true;
      let unmuteFailure = true;
      let scriptReleased = false;
      const requests: string[] = [];
      await page.route('**/api/admin/moderation?*', async (route) => {
        const query = new URL(route.request().url()).searchParams;
        const after = query.get('after');
        const kind = query.get('kind');
        requests.push(`${kind}:${after ?? ''}`);
        await new Promise((resolve) => setTimeout(resolve, initialFailure ? 500 : 120));
        if (kind === 'SCRIPT')
          return route.fulfill({
            json: {
              code: 0,
              data: {
                records: scriptReleased
                  ? []
                  : [
                      {
                        id: longId,
                        name: '脚本封禁岛友',
                        avatar: 'https://circle.test/avatar.svg',
                      },
                    ],
                hasMore: false,
              },
            },
          });
        if (initialFailure || (after && nextFailure))
          return route.fulfill({ status: 503, json: {} });
        return route.fulfill({
          json: {
            code: 0,
            data: {
              records: after ? restrictedUsers.slice(20) : restrictedUsers.slice(0, 20),
              hasMore: !after,
            },
          },
        });
      });
      await page.route('**/api/user/mute/remove?userId=101', (route) => {
        expect(route.request().method()).toBe('POST');
        return route.fulfill({
          json: unmuteFailure
            ? { code: 50000, message: '解除失败，请重试' }
            : { code: 0, data: true },
        });
      });
      await page.route(`**/api/redpacket/script/mark?userId=${longId}&mark=false`, (route) => {
        expect(route.request().method()).toBe('POST');
        scriptReleased = true;
        return route.fulfill({ json: { code: 0, data: true } });
      });

      await page.goto('/admin', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: '思过崖', exact: true }));
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const list = page.getByRole('region', { name: '聊天室禁言名单' });
      await expect(list.getByRole('status').getByText('正在加载聊天室禁言名单…')).toBeVisible();
      await expect(list.getByRole('alert')).toContainText('HTTP 503');
      initialFailure = false;
      await press(list.getByRole('button', { name: '重试', exact: true }));
      const avatar = list.getByRole('img', { name: '禁言岛友的头像', exact: true });
      await expect(avatar).toBeVisible();
      await expect
        .poll(() => avatar.evaluate((image: HTMLImageElement) => image.naturalWidth))
        .toBeGreaterThan(0);
      const unmute = list.getByRole('button', { name: /解除禁言 · 禁言岛友/ });
      expect(await unmute.evaluate((button) => button.getBoundingClientRect().height)).toBe(
        mobile ? 44 : 32,
      );
      await press(unmute);
      const dialog = page.getByRole('dialog', { name: '解除禁言' });
      await expect(dialog).toBeVisible();
      const dialogBody = dialog.getByRole('region', { name: '解除禁言表单' });
      await expect(dialogBody).toHaveCSS('padding-right', mobile ? '20px' : '24px');
      expect(
        await dialogBody.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
      ).toBe(true);
      await page.keyboard.press('Escape');
      await expect(unmute).toBeFocused();
      await press(unmute);
      await press(dialog.getByRole('button', { name: '确认解除' }));
      await expect(dialog.getByRole('alert')).toHaveText('解除失败，请重试');
      unmuteFailure = false;
      await press(dialog.getByRole('button', { name: '确认解除' }));
      await expect(dialog).toBeHidden();
      await expect(list.getByText('已为「禁言岛友」解除禁言')).toBeVisible();
      await expect(list.getByText('禁言岛友', { exact: true })).toBeHidden();
      await expect(list.getByRole('button', { name: /解除禁言 · 岛友 2（102）/ })).toBeFocused();

      const scroll = list.locator('xpath=ancestor::*[@data-radix-scroll-area-viewport][1]');
      const bar = scroll.locator('..').locator('[data-orientation="vertical"]');
      const retry = list.getByRole('button', { name: '重试聊天室禁言名单' });
      await expect(scroll).toBeVisible();
      expect(
        await scroll.evaluate((element) => element.scrollWidth <= element.clientWidth + 1),
      ).toBe(true);
      if (mobile) {
        const client = await page.context().newCDPSession(page);
        const box = (await scroll.boundingBox())!;
        const x = box.x + box.width / 2;
        const y = box.y + box.height - 30;
        try {
          for (let swipe = 0; swipe < 9; swipe += 1) {
            const retryBox = (await retry.count()) ? await retry.boundingBox() : null;
            if (retryBox && retryBox.y + retryBox.height <= box.y + box.height) break;
            await client.send('Input.dispatchTouchEvent', {
              type: 'touchStart',
              touchPoints: [{ x, y }],
            });
            for (let step = 1; step <= 6; step += 1)
              await client.send('Input.dispatchTouchEvent', {
                type: 'touchMove',
                touchPoints: [{ x, y: y - ((box.height - 65) * step) / 6 }],
              });
            // Pause at the end of the drag so the following tap is not consumed by momentum.
            await new Promise((resolve) => setTimeout(resolve, 160));
            await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
          }
        } finally {
          await client.detach();
        }
        await expect(bar).toHaveCSS('visibility', 'hidden');
      } else {
        await scroll.hover();
        await page.mouse.wheel(0, 2200);
        await expect(bar).toBeVisible();
        await expect(bar).toHaveCSS('opacity', '1');
      }
      await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      await expect(retry).toBeVisible();
      expect(requests.filter((request) => request.endsWith(':120'))).toEqual(['MUTE:120']);
      nextFailure = false;
      await press(retry);
      await expect(list.getByText('岛友 21')).toBeVisible();
      await expect(list.getByText('已全部加载')).toBeVisible();
      expect(requests.filter((request) => request.endsWith(':120'))).toEqual([
        'MUTE:120',
        'MUTE:120',
      ]);
      await noOverflow(page);

      await press(page.getByRole('button', { name: '脚本封禁', exact: true }));
      await expect(page.getByRole('button', { name: '脚本封禁', exact: true })).toHaveAttribute(
        'aria-pressed',
        'true',
      );
      const scriptList = page.getByRole('region', { name: '脚本封禁名单' });
      await expect(scriptList.getByRole('img', { name: '脚本封禁岛友的头像' })).toBeVisible();
      await press(scriptList.getByRole('button', { name: /解除封禁 · 脚本封禁岛友/ }));
      const scriptDialog = page.getByRole('dialog', { name: '解除封禁' });
      await expect(scriptDialog.getByText(/并清除快速抢红包检测次数/)).toBeVisible();
      await press(scriptDialog.getByRole('button', { name: '确认解除' }));
      await expect(
        scriptList.getByText('已为「脚本封禁岛友」解除封禁，检测次数已清零'),
      ).toBeVisible();
      await expect(scriptList.getByText('当前没有脚本封禁用户')).toBeVisible();
      await noOverflow(page);

      await page.route('**/api/moments/list', (route) =>
        route.fulfill({ json: { code: 0, data: { total: 0, records: [] } } }),
      );
      await page.route('**/api/event_remind/my/unread/count', (route) =>
        route.fulfill({ json: { code: 0, data: 0 } }),
      );
      await page.route('**/api/event_remind/my/list/page', (route) =>
        route.fulfill({
          json: {
            code: 0,
            data: {
              total: 1,
              records: [
                {
                  id: '202',
                  action: 'script_detection',
                  senderId: '-1',
                  sourceType: 0,
                  sourceId: longId,
                  sourceContent: '合成脚本检测通知',
                  state: 1,
                },
              ],
            },
          },
        }),
      );
      scriptReleased = false;
      await page.goto('/moments/fish-circle', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('button', { name: '消息通知' }));
      await press(page.getByRole('button').filter({ hasText: '合成脚本检测通知' }));
      await press(page.getByRole('button', { name: '解除误封', exact: true }));
      const falsePositive = page.getByRole('dialog', { name: '解除误封' });
      await expect(falsePositive.getByText(/并清除快速抢红包检测次数/)).toBeVisible();
      await press(falsePositive.getByRole('button', { name: '确认解除' }));
      await expect(page.getByRole('button', { name: '已解除脚本封禁' })).toBeVisible();
      expect(scriptReleased).toBe(true);
      await noOverflow(page);
    });
  }

test('ordinary users cannot enter moderation or request the list', async ({ page }) => {
  await blockUnmockedExternalRequests(page);
  await setupAdmin(page, 'wechat', 'light', 'user');
  let requests = 0;
  await page.route('**/api/admin/moderation?*', async (route) => {
    requests += 1;
    await route.abort();
  });
  await page.goto('/admin/moderation', { waitUntil: 'domcontentloaded' });
  await expect(page.getByRole('link', { name: '思过崖', exact: true })).toHaveCount(0);
  await expect(page.getByText('仅管理员可以访问此页面')).toBeVisible();
  expect(requests).toBe(0);
});
