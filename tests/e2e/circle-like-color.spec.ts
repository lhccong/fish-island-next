import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { post } from './fish-circle-fixture';

const moment = { ...post, likeNum: 1, likeUsers: [{ id: '456', name: '合成点赞者' }] };

test.setTimeout(60_000);

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: 动态点赞按钮和名单爱心跟随当前账号的点赞状态`, async ({
      page,
    }, info) => {
      const mobile = page.viewportSize()!.width <= 760;
      const firstList = Promise.withResolvers<void>();
      const firstLike = Promise.withResolvers<void>();
      let empty = true;
      let rejectList = false;
      let liked = false;
      let rejectUnlike = true;
      try {
        await page.addInitScript(
          ({ id, mode }) => {
            localStorage.setItem('fish-island:skin', id);
            localStorage.setItem('fish-island:color-mode', mode);
            sessionStorage.setItem(
              'fish-island-next.session:https%3A%2F%2Fapi.yucoder.cn',
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic-value' }),
            );
          },
          { id: skin.id, mode },
        );
        await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
        await page.route('**/api/user/get/login', (route) =>
          route.fulfill({ json: { code: 0, data: { id: '123', userName: '合成岛友' } } }),
        );
        await page.route('**/api/moments/list', async (route) => {
          await firstList.promise;
          if (rejectList) return route.fulfill({ status: 503, json: {} });
          return route.fulfill({
            json: { code: 0, data: { records: empty ? [] : [moment], total: empty ? 0 : 1 } },
          });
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
        await page.route('**/api/moments/like', async (route) => {
          if (!liked) await firstLike.promise;
          if (liked && rejectUnlike)
            return route.fulfill({ json: { code: 40000, message: '合成操作失败' } });
          liked = !liked;
          return route.fulfill({ json: { code: 0, data: liked } });
        });
        const activate = async (button: ReturnType<typeof page.getByRole>) => {
          if (mobile) await button.tap();
          else await button.click();
        };
        const likerHeartIn = (card: Locator) =>
          card.locator('p').filter({ hasText: '合成点赞者' }).locator('svg');
        await page.goto('/moments/fish-circle', { waitUntil: 'domcontentloaded' });
        await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
        const feed = page.getByRole('main');
        await expect(feed.getByRole('status').filter({ hasText: '正在加载鱼小圈…' })).toBeVisible();
        firstList.resolve();
        await expect(feed.getByText('还没有动态，分享第一条摸鱼日常吧')).toBeVisible();
        rejectList = true;
        await activate(feed.getByRole('button', { name: '刷新动态', exact: true }));
        const retry = feed.getByRole('button', { name: '重试动态', exact: true });
        await expect(retry).toBeVisible();
        rejectList = false;
        empty = false;
        await activate(retry);

        const card = feed.getByRole('article', { name: '合成岛友的动态', exact: true });
        const like = card.getByRole('button', { name: '点赞 1', exact: true });
        const unlike = card.getByRole('button', { name: '取消点赞 2', exact: true });
        const likerHeart = likerHeartIn(card);
        const likerColor = mode === 'light' ? 'rgb(255, 91, 99)' : 'rgb(255, 146, 157)';
        const red = mode === 'light' ? 'rgb(195, 66, 63)' : 'rgb(255, 144, 155)';
        await expect(like.locator('svg')).toHaveCSS('fill', 'none');
        await expect(likerHeart).toHaveCSS('fill', 'none');
        await expect(likerHeart).toHaveCSS('stroke', likerColor);
        await expect(like).not.toHaveCSS('color', red);
        if (mobile) expect((await like.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        else {
          await card.getByRole('button', { name: '查看合成点赞者的用户卡片' }).focus();
          await page.keyboard.press('Tab');
          await expect(like).toBeFocused();
          await expect(like).toHaveCSS('outline-width', '3px');
        }
        if (mobile) await activate(like);
        else await like.press('Enter');
        await expect(like).toBeDisabled();
        await expect(like).toHaveAttribute('aria-pressed', 'false');
        await expect(likerHeart).toHaveCSS('fill', 'none');
        firstLike.resolve();
        await expect(unlike).toBeEnabled();
        await expect(unlike).toHaveAttribute('aria-pressed', 'true');
        if (!mobile) {
          await page.mouse.move(0, 0);
          await expect(unlike).toHaveCSS('color', red);
          await unlike.hover();
        }
        await expect(unlike.locator('svg')).toHaveCSS('fill', red);
        await expect(unlike.locator('span')).toHaveCSS('color', red);
        await expect(likerHeart).toHaveCSS('fill', likerColor);
        if (skin.id === 'moyu-island')
          await card.screenshot({ path: info.outputPath('liked.png'), scale: 'css' });

        await activate(unlike);
        await expect(card.getByRole('alert')).toContainText('合成操作失败');
        await expect(unlike).toHaveCSS('color', red);
        await expect(likerHeart).toHaveCSS('fill', likerColor);
        rejectUnlike = false;
        await activate(unlike);
        await expect(like.locator('svg')).toHaveCSS('fill', 'none');
        await expect(likerHeart).toHaveCSS('fill', 'none');
        if (skin.id === 'moyu-island')
          await card.screenshot({ path: info.outputPath('unliked.png'), scale: 'css' });
        await expect(like).toHaveAttribute('aria-pressed', 'false');
        await expect(like).not.toHaveCSS('color', red);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );

        await activate(feed.getByRole('button', { name: '消息通知', exact: true }));
        const notifications = page.getByRole('dialog', { name: '全部互动消息' });
        await activate(notifications.getByRole('button', { name: /合成通知发送者/ }));
        const detail = page.getByRole('region', { name: '动态详情', exact: true });
        const verifyHeartToggle = async (surface: Locator) => {
          const heart = likerHeartIn(surface);
          await expect(heart).toHaveCSS('fill', 'none');
          await activate(surface.getByRole('button', { name: '点赞 1', exact: true }));
          await expect(heart).toHaveCSS('fill', likerColor);
          await activate(surface.getByRole('button', { name: '取消点赞 2', exact: true }));
          await expect(heart).toHaveCSS('fill', 'none');
        };
        await verifyHeartToggle(detail);

        if (!mobile && ['moyu-island', 'pixel-island'].includes(skin.id)) {
          await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
          await page.goto('/chat', { waitUntil: 'domcontentloaded' });
          const sidebar = page.getByRole('region', { name: '海岛鱼小圈', exact: true });
          await verifyHeartToggle(sidebar);
        }
      } finally {
        firstList.resolve();
        firstLike.resolve();
      }
    });
  }
