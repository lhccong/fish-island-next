import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';
import { post } from './fish-circle-fixture';

const author = { id: '456', name: '合成发帖作者' };
const moment = { ...post, userId: author.id, userName: author.name };
const authorName = `查看${author.name}的用户卡片`;
const authorAvatar = `查看${author.name}的鱼小圈`;

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: post author name opens a card and avatar opens their feed`, async ({
      page,
    }, info) => {
      const filters: string[] = [];
      let profileRequests = 0;
      let profileState: 'loading' | 'error' | 'empty' | 'success' = 'success';
      let release: (() => void) | undefined;
      await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/moments/list', (route) => {
          filters.push(String(route.request().postDataJSON().userId ?? ''));
          return route.fulfill({ json: { code: 0, data: { total: 1, records: [moment] } } });
        });
        await page.route('**/api/moments/detail?*', (route) =>
          route.fulfill({ json: { code: 0, data: moment } }),
        );
        await page.route('**/api/moments/comment/list', (route) =>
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
                    id: '800',
                    senderUser: { userName: '合成通知发送者' },
                    action: 'like',
                    sourceType: 4,
                    sourceId: moment.id,
                    state: 1,
                  },
                ],
              },
            },
          }),
        );
        await page.route('**/api/follow/is-following?*', (route) =>
          route.fulfill({ json: { code: 0, data: false } }),
        );
        await page.route('**/api/user/get/vo?*', async (route) => {
          if (new URL(route.request().url()).searchParams.get('id') !== author.id)
            return route.fallback();
          profileRequests++;
          if (profileState === 'loading')
            await new Promise<void>((resolve) => {
              release = resolve;
            });
          if (profileState === 'error') return route.fulfill({ status: 503, json: {} });
          return route.fulfill({
            json: {
              code: 0,
              data:
                profileState === 'empty'
                  ? null
                  : { id: author.id, userName: author.name, userProfile: '合成作者资料' },
            },
          });
        });
      });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const mobile = page.viewportSize()!.width <= 760;
      const activate = (target: Locator) => (mobile ? target.tap() : target.click());
      const card = page.getByRole('dialog', { name: '用户卡片', exact: true });
      const dismiss = card.getByRole('button', { name: '关闭用户卡片' });

      if (!mobile && (skin.id === 'moyu-island' || skin.id === 'pixel-island')) {
        const sidebar = page.getByRole('region', { name: '海岛鱼小圈', exact: true });
        const sidebarName = sidebar.getByRole('button', { name: authorName, exact: true });
        await expect(sidebarName).toBeVisible();
        expect(profileRequests).toBe(0);
        await activate(sidebarName);
        await expect(card.getByText('合成作者资料')).toBeVisible();
        await activate(dismiss);
        await expect(sidebarName).toBeFocused();
        await activate(sidebar.getByRole('button', { name: authorAvatar, exact: true }));
        await expect(page).toHaveURL(`/moments/fish-circle?userId=${author.id}`);
        await expect.poll(() => filters.at(-1)).toBe(author.id);
        await expect(card).toBeHidden();
      }

      await page.goto('/moments/fish-circle');
      const feed = page.getByRole('region', { name: '鱼小圈列表滚动区', exact: true });
      const name = feed.getByRole('button', { name: authorName, exact: true });
      const avatar = feed.getByRole('button', { name: authorAvatar, exact: true });
      await expect(name).toBeVisible();
      const feedRequests = filters.length;
      const priorProfiles = profileRequests;
      const originalColor = await name.evaluate(
        (el) => getComputedStyle(el.closest('article')!).color,
      );
      await expect(name).toHaveCSS('color', originalColor);
      if (skin.id === 'moyu-island' && mode === 'dark') {
        await name.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath('post-author.png') });
      }

      profileState = 'loading';
      if (mobile) {
        const nameBox = (await name.boundingBox())!;
        const avatarBox = (await avatar.boundingBox())!;
        expect(nameBox.height).toBeGreaterThanOrEqual(44);
        expect(nameBox.width).toBeGreaterThanOrEqual(44);
        expect(nameBox.x).toBeGreaterThanOrEqual(avatarBox.x + avatarBox.width);
        await activate(name);
      } else {
        await name.hover();
        await expect(name).toHaveCSS('color', originalColor);
        await expect(name).toHaveCSS('text-decoration-line', 'underline');
        await avatar.focus();
        await page.keyboard.press('Tab');
        await expect(name).toBeFocused();
        await page.keyboard.press('Enter');
      }
      await expect(card.getByRole('status')).toHaveText('正在读取用户资料…');
      await expect.poll(() => profileRequests).toBe(priorProfiles + 1);
      await expect.poll(() => !!release).toBe(true);
      profileState = 'error';
      release!();
      await expect(card.getByRole('alert')).toBeVisible();
      profileState = 'empty';
      await activate(card.getByRole('button', { name: '重试资料' }));
      await expect(card.getByText('该用户资料暂不可用')).toBeVisible();
      profileState = 'success';
      await activate(card.getByRole('button', { name: '重新读取' }));
      await expect(card.getByText('合成作者资料')).toBeVisible();
      if (mobile) await activate(dismiss);
      else await page.keyboard.press('Escape');
      await expect(name).toBeFocused();
      expect(filters.length).toBe(feedRequests);

      await activate(avatar);
      await expect.poll(() => filters.at(-1)).toBe(author.id);
      await expect(card).toBeHidden();
      await expect(name).toBeVisible();
      await page.goto('/moments/fish-circle');
      await expect(name).toBeVisible();
      await activate(page.getByRole('button', { name: '消息通知', exact: true }));
      const notification = page
        .getByRole('dialog', { name: '全部互动消息' })
        .getByRole('button', { name: /合成通知发送者/ });
      await activate(notification);
      const detail = page.getByRole('region', { name: '动态详情', exact: true });
      const detailName = detail.getByRole('button', { name: authorName, exact: true });
      const detailAvatar = detail.getByRole('button', { name: authorAvatar, exact: true });
      await activate(detailName);
      await expect(card.getByText('合成作者资料')).toBeVisible();
      await activate(dismiss);
      await expect(detailName).toBeFocused();
      await activate(detailAvatar);
      await expect(detail).toBeHidden();
      await expect.poll(() => filters.at(-1)).toBe(author.id);
      await expect(card).toBeHidden();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
