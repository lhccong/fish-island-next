import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { expectNoPageOverflow, setupChatMenu } from './chat-menu-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: chat notification entry and return`, async ({ page }, info) => {
      const mobile = page.viewportSize()!.width <= 760;
      const activate = (target: Locator) => (mobile ? target.tap() : target.click());
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      let reads = 0;
      const chat = await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/event_remind/**', async (route) => {
          const path = new URL(route.request().url()).pathname;
          if (path.endsWith('/count')) return route.fulfill({ json: { code: 0, data: 105 } });
          if (!path.endsWith('/page')) return route.fulfill({ json: { code: 0, data: true } });
          reads++;
          if (reads === 1) {
            await pending;
            return route.fulfill({ status: 503 });
          }
          const records =
            reads === 2
              ? []
              : [
                  {
                    id: '11',
                    state: 0,
                    action: 'system',
                    sourceType: 0,
                    sourceId: '-1',
                    senderUser: { userName: '合成通知' },
                    sourceContent: '测试通知内容',
                  },
                ];
          return route.fulfill({ json: { code: 0, data: { total: records.length, records } } });
        });
      });
      try {
        const button = (name: string) => page.getByRole('button', { name, exact: true });
        const bell = button('消息通知');
        await expect(bell.getByLabel('105 条未读通知')).toHaveText('99+');
        await expect(page.getByLabel('105 条未读通知')).toHaveCount(1);
        await expect(button('切换主题')).toHaveCount(mobile ? 0 : 1);
        await expect(page.getByRole('combobox', { name: '鱼小圈电脑布局' })).toHaveCount(0);
        await expect(page.getByRole('combobox', { name: '调整鱼小圈布局' })).toHaveCount(
          !mobile && skin.id === 'moyu-island' ? 1 : 0,
        );
        if (mobile) {
          const header = page.locator('header').filter({ has: bell });
          await expect(header).toBeInViewport();
          expect(await header.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
          let right = 0;
          for (const name of ['打开宠物悬浮窗', '消息通知', '查看聊天列表', '群聊详情']) {
            const control = button(name);
            await expect(control).toBeInViewport({ ratio: 1 });
            const box = (await control.boundingBox())!;
            expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
            expect(box.x).toBeGreaterThanOrEqual(right);
            right = box.x + box.width;
          }
        } else {
          await expect(
            page
              .getByRole('complementary', { name: '应用导航' })
              .getByRole('button', { name: '消息通知' }),
          ).toBeVisible();
          await bell.hover();
        }
        const draft = page.getByRole('textbox', { name: '消息草稿' });
        await draft.fill('通知返回保留草稿');
        chat.push('991', '通知返回保留消息');
        await expect(page.locator('[data-message-id="991"]')).toBeVisible();
        const { connections, historyRequests } = chat.stats();
        expect(reads).toBe(0);
        if (skin.id === 'moyu-island')
          await page.screenshot({ path: info.outputPath('chat.png'), scale: 'css' });
        await activate(bell);
        const panel = page.getByRole('dialog', { name: '全部互动消息' });
        await expect(panel.getByText('正在加载消息通知…')).toBeVisible();
        await expect(button('刷新消息通知')).toBeDisabled();
        release();
        await activate(button('重试通知'));
        await expect(panel.getByText('暂无互动消息')).toBeVisible();
        await activate(button('刷新消息通知'));
        await expect(panel).toBeInViewport({ ratio: 1 });
        await activate(panel.getByText('合成通知', { exact: true }));
        const back = button('返回原页面');
        await expect(back).toBeFocused();
        await activate(back);
        await expect(bell).toBeFocused();
        await expect(draft).toHaveText('通知返回保留草稿');
        await expect(page.locator('[data-message-id="991"]')).toBeVisible();
        await bell.press('Enter');
        await expect(panel).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(bell).toBeFocused();
        await expectNoPageOverflow(page);
        expect(chat.stats()).toMatchObject({ connections, historyRequests });
      } finally {
        release();
        chat.dispose();
      }
    });
  }
