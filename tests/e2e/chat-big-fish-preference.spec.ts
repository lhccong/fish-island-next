import { expect, test, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

test.use({ serviceWorkers: 'block' });

const fish = (id: string, content: string) => ({
  id,
  content,
  bigFish: true,
  sender: { id: '-2', name: '大肥鱼' },
  timestamp: 1794441600000 + Number(id),
});

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} shows or hides big fish per browser`, async ({ page }, info) => {
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ ...viewport, height: 600 });
      let historyRequests = 0;
      let onlineRequest: Route | undefined;
      let holdMembers = true;
      const fixture = await setupChatMenu(
        page,
        skin.id,
        mode,
        'user',
        async () => {
          await page.route('**/api/chat/message/page/vo', (route) => {
            historyRequests++;
            return route.fulfill({
              json: {
                code: 0,
                data: { records: [{ messageWrapper: { message: fish('100', '合成历史台词') } }] },
              },
            });
          });
          await page.route('**/api/chat/online/user', (route) => {
            if (!holdMembers) return route.fulfill({ json: { code: 0, data: [] } });
            onlineRequest = route;
          });
        },
        false,
      );
      const mobile = viewport.width <= 760;
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      const dialogue = page.locator('[data-message-kind="big-fish"]');
      const toggle = page.getByRole('switch', { name: '显示大肥鱼对话' });
      const details = page.getByRole('button', { name: '群聊详情', exact: true });
      const close = page.getByRole('button', { name: '关闭在线列表' });
      const memberPanel = page.getByRole('complementary', { name: '在线成员', exact: true });
      const activate = async () => {
        if (mobile) await toggle.tap();
        else {
          await toggle.focus();
          await expect(toggle).toBeFocused();
          await page.keyboard.press('Space');
        }
      };

      await expect(dialogue).toHaveText(/合成历史台词/);
      await draft.fill('保留的合成草稿');
      await details.click();
      await expect(toggle).toBeChecked();
      await expect(page.getByText('正在获取在线成员…')).toBeVisible();
      await expect.poll(() => Boolean(onlineRequest)).toBe(true);
      await onlineRequest!.fulfill({ status: 500 });
      await expect(memberPanel.getByRole('alert')).toContainText('在线成员加载失败');
      onlineRequest = undefined;
      await memberPanel.getByRole('button', { name: '重试' }).click();
      await expect.poll(() => Boolean(onlineRequest)).toBe(true);
      await onlineRequest!.fulfill({ json: { code: 0, data: [] } });
      await expect(page.getByText('暂无在线成员，可稍后刷新查看。')).toBeVisible();
      onlineRequest = undefined;
      await memberPanel.getByRole('button', { name: '刷新', exact: true }).click();
      await expect.poll(() => Boolean(onlineRequest)).toBe(true);
      await onlineRequest!.fulfill({
        json: {
          code: 0,
          data: Array.from({ length: 16 }, (_, index) => ({
            id: `${200 + index}`,
            name: `合成岛友${index + 1}`,
          })),
        },
      });
      await expect(memberPanel.getByRole('heading', { name: '在线成员（16）' })).toBeVisible();
      await toggle.scrollIntoViewIfNeeded();
      expect((await toggle.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      const scrollArea = memberPanel.getByRole('region', { name: '在线成员滚动区' });
      expect(await scrollArea.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      expect(await scrollArea.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      const area = (await scrollArea.boundingBox())!;
      const control = (await toggle.boundingBox())!;
      expect(area.x + area.width - control.x - control.width).toBeGreaterThanOrEqual(
        mobile ? 20 : 24,
      );
      await activate();
      await expect(toggle).not.toBeChecked();
      const scrollbar = memberPanel.locator('[data-orientation="vertical"]');
      await expect(scrollbar).toHaveCSS('visibility', mobile ? 'hidden' : 'visible');
      if (!mobile) await expect(scrollbar).toHaveCSS('opacity', '1');
      await memberPanel.screenshot({ path: info.outputPath('settings.png') });
      await close.click();
      await expect(dialogue).toHaveCount(0);
      fixture.broadcast(fish('101', '合成实时台词'));
      fixture.push('102', '正常消息仍可见');
      await expect(page.getByText('正常消息仍可见', { exact: true })).toBeVisible();
      await expect(dialogue).toHaveCount(0);
      await expect(draft).toHaveText('保留的合成草稿');

      await details.click();
      await activate();
      await close.click();
      await expect(dialogue).toHaveCount(2);
      await expect(dialogue.last()).toHaveText(/合成实时台词/);
      expect(fixture.stats().connections).toBe(1);
      expect(historyRequests).toBe(1);

      await details.click();
      await activate();
      holdMembers = false;
      await page.reload();
      await expect(page.getByText('暂无消息，连接后将在这里接收新消息')).toBeVisible();
      await details.click();
      await expect(toggle).not.toBeChecked();
      await page.evaluate(() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key, value) {
          if (key === 'fish-island:chat:show-big-fish') throw new Error('synthetic storage denial');
          original.call(this, key, value);
        };
      });
      await activate();
      await expect(toggle).toBeChecked();
      await expect(page.getByText('大肥鱼显示设置未能保存，当前页面已生效')).toBeVisible();
      await close.click();
      await expect(dialogue).toHaveText(/合成历史台词/);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}
