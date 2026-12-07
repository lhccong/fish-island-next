import { expect, test, type Locator, type Page, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { forumFixture } from './forum-fixture';
import { post as moment } from './fish-circle-fixture';

const shareName = '分享到聊天室';

function navigate(page: Page, path: string) {
  return page.evaluate((next) => {
    history.pushState(history.state, '', next);
    dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }, path);
}

async function shareButton(button: Locator, mobile: boolean) {
  await button.scrollIntoViewIfNeeded();
  const box = (await button.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  expect(
    await button.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return (
        rect.left >= 0 &&
        rect.right <= innerWidth &&
        document.documentElement.scrollWidth <= innerWidth
      );
    }),
  ).toBe(true);
  if (mobile) await button.tap();
  else {
    await button.press('Tab');
    await button.focus();
    await expect(button).toHaveCSS('outline-style', 'solid');
    await button.press('Enter');
  }
}

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} 公共分享、去重重试与原文直达`, async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = page.viewportSize()!.width <= 760;
      await forumFixture(page, skin.id, mode);
      let held: Route | undefined;
      const commands: { content: string; clientMessageId: string }[] = [];
      await page.route('**/api/chat/message/page/vo', (route) =>
        route.fulfill({ json: { code: 0, data: { records: [] } } }),
      );
      await page.route('**/api/chat/message/send', (route) => {
        commands.push(route.request().postDataJSON());
        held = route;
      });
      function confirm(id: string) {
        return held!.fulfill({
          json: {
            code: 0,
            data: {
              message: {
                ...commands.at(-1),
                id,
                sender: { id: '17', name: '论坛测试岛友' },
                timestamp: Number(id),
              },
            },
          },
        });
      }
      const privateMoment = { ...moment, id: '1002', content: '私密动态内容', visibility: 1 };
      let circleEmpty = true;
      await page.route('**/api/moments/list', (route) =>
        route.fulfill({
          json: {
            code: 0,
            data: {
              records: circleEmpty ? [] : [moment, privateMoment],
              total: circleEmpty ? 0 : 2,
            },
          },
        }),
      );
      await page.route('**/api/moments/comment/list', (route) =>
        route.fulfill({ json: { code: 0, data: { records: [], total: 0 } } }),
      );
      const firstDetail = Promise.withResolvers<void>();
      let detailReady = false;
      await page.route('**/api/moments/detail?*', async (route) => {
        expect(new URL(route.request().url()).searchParams.get('id')).toBe(moment.id);
        if (!detailReady) {
          await firstDetail.promise;
          return route.fulfill({ json: { code: 50000, message: '合成原文读取失败' } });
        }
        return route.fulfill({ json: { code: 0, data: moment } });
      });

      await page.goto('/chat');
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('等待发送的合成草稿');
      await navigate(page, '/post');
      const forumShare = page
        .locator('[data-post-id="1"]')
        .getByRole('button', { name: shareName });
      await expect(forumShare).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      await expect(forumShare).toHaveCSS('border-top-width', '0px');
      await expect(forumShare.locator('svg')).toHaveCSS('width', '14px');
      await shareButton(forumShare, mobile);
      await expect(page.getByText('正在分享到聊天室…', { exact: true })).toBeVisible();
      await expect(forumShare).toBeDisabled();
      await expect.poll(() => commands.length).toBe(1);
      await forumShare.dispatchEvent('click');
      expect(commands[0]?.content).toBe(
        `【岛闻】岛上的第 1 个话题\n${new URL(page.url()).origin}/post/1`,
      );
      await held!.fulfill({ json: { code: 50000, message: '合成发送失败' } });
      await expect(page.getByText('分享失败，点击分享图标重试')).toBeVisible();
      expect(commands).toHaveLength(1);
      await shareButton(forumShare, mobile);
      await expect.poll(() => commands.length).toBe(2);
      expect(commands[1]).toEqual(commands[0]);
      await confirm('1794530000001');
      await expect(page.getByText('已分享到聊天室', { exact: true })).toBeVisible();
      await expect(page).toHaveURL('/post');

      await navigate(page, '/moments/fish-circle');
      await expect(page.getByText('还没有动态，分享第一条摸鱼日常吧')).toBeVisible();
      await expect(page.getByRole('button', { name: shareName })).toHaveCount(0);
      circleEmpty = false;
      await page.getByRole('button', { name: '刷新动态', exact: true }).click();
      const publicCard = page.locator(`#circle-moment-${moment.id}`);
      const privateCard = page.locator('#circle-moment-1002');
      await expect(privateCard.getByText('仅自己可见')).toBeVisible();
      await expect(privateCard.getByRole('button', { name: shareName })).toHaveCount(0);
      await shareButton(publicCard.getByRole('button', { name: shareName }), mobile);
      await expect.poll(() => commands.length).toBe(3);
      expect(commands[2]?.content).toBe(
        `【鱼小圈】合成岛友的动态\n${new URL(page.url()).origin}/moments/fish-circle?momentId=1001`,
      );
      await confirm('1794530000002');
      await expect(page.getByText('已分享到聊天室', { exact: true })).toBeVisible();
      await expect(page).toHaveURL('/moments/fish-circle');

      await navigate(page, '/chat');
      await expect(draft).toHaveText('等待发送的合成草稿');
      const forumLink = page.getByRole('link', { name: '岛闻 岛上的第 1 个话题', exact: true });
      const momentLink = page.getByRole('link', { name: '鱼小圈 合成岛友的动态', exact: true });
      await expect(forumLink).toHaveCount(1);
      await expect(momentLink).toHaveCount(1);
      for (const card of [forumLink, momentLink]) {
        await expect(card).toHaveCSS('border-top-width', '1px');
        const box = (await card.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(64);
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);
        const bubble = card.locator('..');
        await expect(bubble).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
      }
      if (skin.id === 'wechat' && mode === 'dark') {
        await momentLink.scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath('share-chat.png') });
      }
      if (mobile) await forumLink.tap();
      else await forumLink.press('Enter');
      await expect(page).toHaveURL('/post/1');
      await expect(
        page.getByRole('group', { name: '帖子互动' }).getByRole('button', { name: shareName }),
      ).toBeVisible();
      await page.goBack();
      if (mobile) await momentLink.tap();
      else await momentLink.press('Enter');
      await expect(page).toHaveURL('/moments/fish-circle?momentId=1001');
      const detail = page.getByRole('region', { name: '动态详情', exact: true });
      await expect(detail.getByText('正在加载动态详情…', { exact: true })).toBeVisible();
      firstDetail.resolve();
      await expect(detail.getByRole('alert')).toContainText('合成原文读取失败');
      detailReady = true;
      await detail.getByRole('button', { name: '重试详情' }).click();
      await expect(detail.getByText(moment.content, { exact: true })).toBeVisible();
      await expect(detail.getByRole('button', { name: shareName })).toBeVisible();
      if (skin.id === 'wechat' && mode === 'dark') {
        await detail.getByRole('button', { name: shareName }).scrollIntoViewIfNeeded();
        await page.screenshot({ path: info.outputPath('share-circle.png') });
      }
      await detail.getByRole('button', { name: '返回鱼小圈' }).click();
      await expect(page).toHaveURL('/moments/fish-circle');
      await expect(publicCard.getByRole('button', { name: shareName })).toBeVisible();
    });
  }
}

for (const skin of ['moyu-island', 'pixel-island']) {
  for (const mode of ['light', 'dark']) {
    test(`${skin} ${mode} 从聊天室侧栏分享动态`, async ({ page }) => {
      test.skip(page.viewportSize()!.width <= 760, '手机使用鱼小圈整页');
      await forumFixture(page, skin, mode);
      await page.route('**/api/moments/list', (route) =>
        route.fulfill({ json: { code: 0, data: { records: [moment], total: 1 } } }),
      );
      let sent = 0;
      await page.route('**/api/chat/message/send', (route) => {
        sent++;
        return route.fulfill({
          json: {
            code: 0,
            data: {
              message: {
                ...route.request().postDataJSON(),
                id: '1794530000003',
                sender: { id: '17', name: '论坛测试岛友' },
                timestamp: 1794530000003,
              },
            },
          },
        });
      });
      await page.goto('/chat');
      const sidebar = page.getByRole('region', { name: '海岛鱼小圈', exact: true });
      await shareButton(sidebar.getByRole('button', { name: shareName }), false);
      await expect(page.getByText('已分享到聊天室', { exact: true })).toBeVisible();
      await expect(page.getByRole('link', { name: '鱼小圈 合成岛友的动态' })).toBeVisible();
      expect(sent).toBe(1);
    });
  }
}

test('访客分享帖子时使用现有登录入口', async ({ page }) => {
  await forumFixture(page, 'wechat', 'light', 'guest');
  let sent = 0;
  await page.route('**/api/chat/message/send', (route) => {
    sent++;
    return route.abort();
  });
  await page.goto('/post/1');
  const share = page
    .getByRole('group', { name: '帖子互动' })
    .getByRole('button', { name: shareName });
  await shareButton(share, page.viewportSize()!.width <= 760);
  await expect(page.getByRole('textbox', { name: '账号或邮箱', exact: true })).toBeVisible();
  expect(sent).toBe(0);
});
