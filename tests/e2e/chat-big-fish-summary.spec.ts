import { expect, test, type Locator, type WebSocketRoute } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';

test.use({ serviceWorkers: 'block' });
test.setTimeout(60000);

for (const entry of ['/chat', '/chat/mini']) {
  for (const skin of builtinSkins) {
    for (const mode of ['light', 'dark']) {
      test(`${entry} ${skin.id} ${mode} requests a chat summary and keeps the draft`, async ({
        page,
      }, info) => {
        const mobile = info.project.name.startsWith('mobile');
        const activate = (target: Locator) => (mobile ? target.tap() : target.click());
        let socket: WebSocketRoute | undefined;
        const sent: string[] = [];
        await page.addInitScript(
          ({ skin, mode }) => {
            localStorage.setItem('fish-island:skin', skin);
            localStorage.setItem('fish-island:color-mode', mode);
          },
          { skin: skin.id, mode },
        );
        await page.routeWebSocket(/\/ws\//, (route) => {
          socket = route;
        });
        await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
        await page.route('**/api/chat/message/page/vo', (route) =>
          route.fulfill({ json: { code: 0, data: { records: [] } } }),
        );
        await page.route('**/api/chat/message/send', (route) => {
          const input = route.request().postDataJSON();
          sent.push(input.content);
          return route.fulfill({
            json: {
              code: 0,
              data: {
                message: {
                  id: `request-${sent.length}`,
                  clientMessageId: input.clientMessageId,
                  content: input.content,
                  sender: { id: '123', name: '合成岛友' },
                  timestamp: Date.now(),
                },
              },
            },
          });
        });
        await page.route('**/api/user/**', (route) =>
          route.fulfill({
            json: {
              code: 0,
              data: {
                id: '123',
                userName: '合成岛友',
                userRole: 'user',
                saTokenInfo: { tokenName: 'test-session', tokenValue: 'synthetic-value' },
              },
            },
          }),
        );
        const post = (request: number, status: string, text: string) => {
          const message =
            status === 'speech'
              ? {
                  id: 'summary-result',
                  roomId: '-1',
                  bigFish: true,
                  sender: { id: '-2', name: '大肥鱼' },
                  content: text,
                  timestamp: Date.now(),
                }
              : undefined;
          socket!.send(
            JSON.stringify({
              type: 'bigFish',
              data: {
                id: `request-${request}`,
                roomId: '-1',
                status,
                text,
                summary: true,
                message,
              },
            }),
          );
        };
        await page.goto(entry, { waitUntil: 'domcontentloaded' });
        await page
          .getByRole('textbox', { name: '账号或邮箱', exact: true })
          .fill('synthetic-account');
        await page.getByLabel('密码', { exact: true }).fill('synthetic-password');
        await page.getByRole('button', { name: '登录', exact: true }).click();
        await expect.poll(() => Boolean(socket)).toBe(true);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);

        const draft = page.getByRole('textbox', { name: '消息草稿' });
        const messages = page.getByRole('region', { name: '群聊实时消息', exact: true });
        const viewport = messages.getByRole('region', { name: '群聊消息区', exact: true });
        const tools = page.getByRole('button', { name: '更多聊天工具', exact: true });
        const button = page.getByRole('button', { name: '肥鱼总结', exact: true });
        const menuItem = page.getByRole('menuitem', { name: '肥鱼总结', exact: true });
        const send = page.getByRole('button', { name: '发送', exact: true });
        await draft.fill('待发送的合成草稿');
        let tool = button;
        if (!(await button.isVisible())) {
          await activate(tools);
          if (!(await button.isVisible())) tool = menuItem;
          await expect(tool).toBeVisible();
          if (!mobile) {
            await page.keyboard.press('Escape');
            await expect(tool).toBeHidden();
            await expect(tools).toBeFocused();
            await activate(tools);
          }
        }
        if (mobile) {
          expect((await tool.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await tool.tap();
        } else {
          await tool.focus();
          await expect(tool).toBeFocused();
          await tool.press('Enter');
        }
        await expect.poll(() => sent).toEqual(['肥鱼总结']);
        await expect(draft).toHaveText('待发送的合成草稿');
        post(1, 'thinking', '');
        const loading = messages.getByText('正在总结最近的聊天…', { exact: true });
        await expect(loading).toBeVisible();
        await expect(loading.locator('..').locator('svg')).toBeVisible();
        if (tool === menuItem) await activate(tools);
        await expect(tool).toBeDisabled();

        const text = `最近聊天总结\n• 合成小舟提议周五集合。\n• 合成海星负责同步地点。\n• ${'长文本合成内容'.repeat(70)}`;
        post(1, 'speech', text);
        const result = page.getByText('最近聊天总结', { exact: false });
        await expect(result).toBeVisible();
        await expect(result).toContainText('合成小舟提议周五集合');
        await expect(result).toContainText('合成海星负责同步地点');
        await expect(result).toHaveCSS('white-space', 'pre-wrap');
        await expect(loading).toHaveCount(0);
        if (tool === menuItem) {
          await page.keyboard.press('Escape');
          await expect(tools).toBeFocused();
        }
        await expect(draft).toHaveText('待发送的合成草稿');

        for (const [request, feedback] of [
          [2, '最近的聊天里没有可总结的文字。'],
          [3, '肥鱼总结失败，请重新发送「肥鱼总结」。'],
          [4, '今天的肥鱼总结已用完（每日 1 次），北京时间零点恢复。'],
          [5, '今天的肥鱼总结已用完（每日 5 次），北京时间零点恢复。'],
        ] as const) {
          await draft.fill('肥鱼总结');
          await activate(send);
          await expect.poll(() => sent.length).toBe(request);
          if (request === 5) await page.clock.install();
          const draftBefore = (await draft.boundingBox())!;
          post(request, 'error', feedback);
          const notice = messages.getByText(feedback, { exact: true });
          await expect(notice).toBeVisible();
          await expect(notice).toHaveCSS('pointer-events', 'none');
          const [noticeBox, draftBox, viewportBox] = await Promise.all([
            notice.boundingBox(),
            draft.boundingBox(),
            viewport.boundingBox(),
          ]);
          expect(noticeBox!.y).toBeGreaterThanOrEqual(viewportBox!.y);
          expect(noticeBox!.y - viewportBox!.y).toBeLessThanOrEqual(24);
          expect(draftBox).toEqual(draftBefore);
          if (request === 5) {
            await page.clock.fastForward(2500);
            await expect(notice).toBeVisible();
            await page.clock.fastForward(2500);
            await expect(notice).toBeHidden();
          }
        }
        await expect(result).toHaveCount(1);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
        ).toBe(true);
      });
    }
  }
}
