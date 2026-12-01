import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';
import { post } from './fish-circle-fixture';
import { expectLikerLayout, syntheticLikers } from './circle-liker-layout';

const name = '合成岛友';
const replyName = '合成回复作者'.repeat(8);
const authorButton = `查看${name}的用户卡片`;
const longProfile = Array.from({ length: 40 }, (_, i) => `合成长资料第 ${i + 1} 行`).join('\n');
const records = [
  {
    id: '3000',
    userId: '400',
    userName: name,
    content: '合成主评论',
    children: [
      {
        id: '3001',
        userId: '401',
        userName: replyName,
        replyUserId: 400,
        replyUserName: name,
        content: '合成回复',
      },
      {
        id: '3002',
        userId: '402',
        userName: '合成后续回复',
        replyUserName: '旧版回复目标',
        content: '旧版回复仅包含目标昵称',
      },
    ],
  },
];
const likerButton = '查看本人合成的用户卡片';
const moment = {
  ...post,
  userName: '合成动态作者',
  commentNum: 3,
  likeNum: syntheticLikers.length,
  likeUsers: syntheticLikers,
};

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: comment and liker names open the shared user card`, async ({
      page,
    }, info) => {
      const requested: string[] = [];
      const likerRequests: string[] = [];
      let response: 'wait' | 'success' | 'empty' = 'success';
      let liked = false;
      let release: (() => void) | undefined;
      await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/moments/list', (route) =>
          route.fulfill({ json: { code: 0, data: { total: 1, records: [moment] } } }),
        );
        await page.route('**/api/moments/comment/list', (route) =>
          route.fulfill({ json: { code: 0, data: { total: 1, records } } }),
        );
        await page.route('**/api/moments/detail?*', (route) =>
          route.fulfill({ json: { code: 0, data: moment } }),
        );
        await page.route('**/api/moments/like', (route) => {
          liked = !liked;
          return route.fulfill({ json: { code: 0, data: liked } });
        });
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
          const id = new URL(route.request().url()).searchParams.get('id');
          if (id === '410' || id === '411') {
            likerRequests.push(id);
            return route.fulfill({
              json: { code: 0, data: { id, userName: '本人合成', userProfile: `点赞资料 ${id}` } },
            });
          }
          if (id !== '400' && id !== '401') return route.fallback();
          requested.push(id);
          if (response === 'wait') {
            await new Promise<void>((resolve) => {
              release = resolve;
            });
            return route.fulfill({ status: 503, json: {} });
          }
          return route.fulfill({
            json: {
              code: 0,
              data:
                response === 'empty'
                  ? null
                  : {
                      id,
                      userName: id === '400' ? name : replyName,
                      userProfile: id === '400' ? '合成资料 400' : longProfile,
                    },
            },
          });
        });
      });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const mobile = page.viewportSize()!.width <= 760;
      const activate = (target: Locator) => (mobile ? target.tap() : target.click());
      const originalColor = (target: Locator) =>
        target.evaluate((el) => getComputedStyle(el.closest('p')!).color);
      const card = page.getByRole('dialog', { name: '用户卡片', exact: true });
      const dismiss = card.getByRole('button', { name: '关闭用户卡片' });
      const hasSidebar = !mobile && (skin.id === 'moyu-island' || skin.id === 'pixel-island');
      if (hasSidebar) {
        const sidebar = page.getByRole('region', { name: '海岛鱼小圈', exact: true });
        const sidebarPost = sidebar.getByRole('article', { name: `${moment.userName}的动态` });
        await activate(sidebarPost.getByRole('button', { name: likerButton }).first());
        await expect(card.getByText('点赞资料 410')).toBeVisible();
        await activate(dismiss);
        expect(likerRequests.splice(0)).toEqual(['410']);
        await activate(sidebarPost.getByRole('button', { name: '评论 3' }));
        const islandAuthor = sidebarPost.getByRole('button', { name: authorButton });
        await expect(islandAuthor).toBeVisible();
        expect(requested).toEqual([]);
        await activate(islandAuthor);
        await expect(card.getByText('合成资料 400')).toBeVisible();
        await activate(dismiss);
        await expect(card).toBeHidden();
        await expect(islandAuthor).toBeFocused();
        expect(requested.splice(0)).toEqual(['400']);
      }

      await page.goto('/moments/fish-circle');
      const feed = page.getByRole('region', { name: '鱼小圈列表滚动区', exact: true });
      const article = feed.getByRole('article', { name: `${moment.userName}的动态` });
      const sameNameLikes = article.getByRole('button', { name: likerButton });
      await expect(sameNameLikes).toHaveCount(2);
      expect(likerRequests).toEqual([]);
      const firstLiker = sameNameLikes.first();
      const likesColor = await originalColor(firstLiker);
      await expect(firstLiker).toHaveCSS('color', likesColor);
      await expectLikerLayout(firstLiker, mobile);
      if (skin.id === 'moyu-island' && mode === 'dark')
        await firstLiker
          .locator('xpath=ancestor::p[1]')
          .screenshot({ path: info.outputPath('liker-layout.png') });
      if (mobile) {
        await activate(firstLiker);
      } else {
        await firstLiker.hover();
        await expect(firstLiker).toHaveCSS('color', likesColor);
        await expect(firstLiker).toHaveCSS('text-decoration-line', 'underline');
        await firstLiker.press('Enter');
      }
      await expect(card.getByText('点赞资料 410')).toBeVisible();
      await activate(dismiss);
      await expect(firstLiker).toBeFocused();
      await activate(article.getByRole('button', { name: `点赞 ${moment.likeNum}`, exact: true }));
      await expect(sameNameLikes).toHaveCount(3);
      await activate(
        article.getByRole('button', { name: `取消点赞 ${moment.likeNum + 1}`, exact: true }),
      );
      await expect(sameNameLikes).toHaveCount(2);

      await activate(article.getByRole('button', { name: '评论 3' }));
      const draft = article.getByRole('textbox', { name: '评论内容' });
      await draft.fill('合成未发送的评论草稿');
      const rootAuthor = article.getByRole('button', { name: authorButton });
      const commentList = article.getByRole('region', { name: '评论列表' });
      await rootAuthor.scrollIntoViewIfNeeded();
      const authorColor = await originalColor(rootAuthor);
      await expect(rootAuthor).toHaveCSS('color', authorColor);
      expect(requested).toEqual([]);
      expect(await commentList.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const initialScroll = await commentList.evaluate((element) => element.scrollTop);
      response = 'wait';
      if (mobile) {
        expect((await rootAuthor.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await activate(rootAuthor);
      } else {
        await rootAuthor.hover();
        await expect(rootAuthor).toHaveCSS('color', authorColor);
        await expect(rootAuthor).toHaveCSS('text-decoration-line', 'underline');
        await rootAuthor.focus();
        await page.keyboard.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(rootAuthor).toBeFocused();
        await expect(rootAuthor).toHaveCSS('outline-width', '2px');
        await page.keyboard.press('Enter');
      }
      await expect(card.getByRole('status')).toHaveText('正在读取用户资料…');
      await expect.poll(() => !!release).toBe(true);
      release!();
      await expect(card.getByRole('alert')).toBeVisible();
      response = 'success';
      await activate(card.getByRole('button', { name: '重试资料' }));
      await expect(card.getByText('合成资料 400')).toBeVisible();
      if (mobile) await activate(dismiss);
      else await page.keyboard.press('Escape');
      await expect(rootAuthor).toBeFocused();
      await expect(draft).toHaveValue('合成未发送的评论草稿');
      expect(await commentList.evaluate((element) => element.scrollTop)).toBe(initialScroll);

      await activate(article.getByRole('button', { name: '查看 2 条回复' }));
      const reply = article.locator('[data-comment-id="3001"]');
      const replyAuthor = reply.getByRole('button', { name: `查看${replyName}的用户卡片` });
      await expect(article.getByText('旧版回复目标', { exact: false })).toBeVisible();
      await expect(article.getByRole('button', { name: /旧版回复目标/ })).toHaveCount(0);
      if (skin.id === 'moyu-island' && mode === 'dark') {
        await replyAuthor.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath('comment-names.png') });
      }
      response = 'empty';
      await activate(replyAuthor);
      await expect(card.getByText('该用户资料暂不可用')).toBeVisible();
      response = 'success';
      await activate(card.getByRole('button', { name: '重新读取' }));
      await expect(card.getByRole('heading', { name: replyName })).toBeVisible();
      const cardScroll = card.getByRole('region', { name: '用户卡片内容' });
      expect(await cardScroll.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(cardScroll).toHaveCSS('padding-right', mobile ? '20px' : '24px');
      const scrollbar = cardScroll.locator('..').locator('[data-orientation="vertical"]');
      if (mobile) {
        await expect(scrollbar).toBeHidden();
        const box = (await cardScroll.boundingBox())!;
        const touch = await page.context().newCDPSession(page);
        const x = box.x + box.width / 2;
        const y = box.y + box.height * 0.75;
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (let i = 1; i <= 6; i++)
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - 36 * i }],
          });
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await touch.detach();
      } else {
        await cardScroll.hover();
        await expect(scrollbar).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 240);
      }
      await expect.poll(() => cardScroll.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await cardScroll.press('End');
      await expect
        .poll(() => cardScroll.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
        .toBeLessThanOrEqual(1);
      if (skin.id === 'moyu-island' && mode === 'dark')
        await page.screenshot({ path: info.outputPath('comment-user-card.png') });
      await activate(dismiss);
      await expect(replyAuthor).toBeFocused();
      const replyTarget = reply.getByRole('button', { name: authorButton });
      await activate(replyTarget);
      await expect(card.getByText('合成资料 400')).toBeVisible();
      await activate(dismiss);
      await expect(replyTarget).toBeFocused();

      await activate(page.getByRole('button', { name: '消息通知', exact: true }));
      const notifications = page.getByRole('dialog', { name: '全部互动消息' });
      const notification = notifications.getByRole('button', { name: /合成通知发送者/ });
      await expect(notification).toBeVisible();
      await activate(notification);
      const detail = page.getByRole('region', { name: '动态详情', exact: true });
      const secondLiker = detail.getByRole('button', { name: likerButton }).nth(1);
      await activate(secondLiker);
      await expect(card.getByText('点赞资料 411')).toBeVisible();
      await activate(dismiss);
      await expect(secondLiker).toBeFocused();
      expect(likerRequests).toEqual(['410', '411']);
      const detailAuthor = detail.getByRole('button', { name: authorButton });
      await activate(detailAuthor);
      await expect(card.getByText('合成资料 400')).toBeVisible();
      await activate(dismiss);
      await expect(detailAuthor).toBeFocused();
      expect(requested).toEqual(['400', '400', '401', '401', '400', '400']);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
