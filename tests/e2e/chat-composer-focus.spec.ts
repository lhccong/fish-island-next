import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

test.setTimeout(60000);

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: composer divider stays neutral when focused`, async ({
      page,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const composer = page.getByRole('region', { name: '群聊输入区', exact: true });
      const draft = page.getByRole('textbox', { name: '消息草稿', exact: true });
      const shortDraft = '草稿';
      await draft.fill(shortDraft);
      await draft.evaluate((el) => el.blur());
      const baseline = await composer.evaluate((el) => {
        const style = getComputedStyle(el);
        return {
          color: style.borderTopColor,
          width: style.borderTopWidth,
          height: el.getBoundingClientRect().height,
        };
      });
      const checkFocus = async (expectedHeight = baseline.height) => {
        await expect(draft).toBeFocused();
        await expect(composer).toHaveCSS('border-top-color', baseline.color);
        await expect(composer).toHaveCSS('border-top-width', baseline.width);
        await expect(draft).toHaveCSS('outline-style', 'none');
        await expect(draft).toHaveCSS('box-shadow', 'none');
        await expect(composer).toHaveCSS('box-shadow', 'none');
        expect(await composer.evaluate((el) => el.getBoundingClientRect().height)).toBe(
          expectedHeight,
        );
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      };
      if (page.viewportSize()!.width <= 760) await draft.tap();
      else await draft.click();
      await checkFocus();
      await draft.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await checkFocus();
      await expect(draft).toHaveText(shortDraft);
      await draft.evaluate((el) => el.blur());
      await expect(composer).toHaveCSS('box-shadow', 'none');
      await expect(composer).toHaveCSS('border-top-color', baseline.color);
      fixture.broadcast({
        id: '1',
        content: '合成消息',
        sender: { id: '456', name: '岛友' },
        timestamp: Date.now(),
      });
      await expect(page.getByText('合成消息', { exact: true })).toBeVisible();
      await draft.focus();
      await checkFocus();
      const mentionedDraft = `${shortDraft} @岛友 `;
      await draft.fill(mentionedDraft);
      const mentionHeight = (await composer.boundingBox())!.height;
      await draft.fill(shortDraft);
      const mention = page.getByRole('button', { name: '@岛友', exact: true });
      if (page.viewportSize()!.width <= 760) await mention.tap();
      else await mention.click();
      await expect(draft).toHaveText(mentionedDraft);
      await expect(page.getByText('已将提及放入草稿', { exact: true })).toHaveCount(0);
      await expect(composer.getByRole('status')).toHaveCount(0);
      await checkFocus(mentionHeight);
      await page.screenshot({ path: info.outputPath('focused.png') });
      await draft.fill('字'.repeat(5001));
      const limit = '消息不能超过 5000 字';
      const messageArea = page.getByRole('region', { name: '群聊实时消息', exact: true });
      await expect(messageArea.getByRole('status').filter({ hasText: limit })).toBeVisible();
      await expect(composer.getByText(limit)).toHaveCount(0);
      const send = composer.getByRole('button', { name: '发送', exact: true });
      await expect(send).toBeDisabled();
      await draft.fill(shortDraft);
      await expect(messageArea.getByText(limit)).toHaveCount(0);
      await expect(send).toBeEnabled();
      await checkFocus();
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      let fail = true;
      await page.route('**/api/chat/message/page/vo', async (route) => {
        await pending;
        if (fail) return route.fulfill({ status: 503 });
        return route.fulfill({ json: { code: 0, data: { records: [] } } });
      });
      const mobile = page.viewportSize()!.width <= 760;
      const leave = mobile
        ? page.getByRole('link', { name: '返回热榜', exact: true })
        : page
            .getByRole('navigation', { name: '主要功能', exact: true })
            .getByRole('link', { name: '热榜', exact: true });
      if (mobile) await leave.tap();
      else await leave.click();
      const enter = page
        .getByRole('navigation', { name: '主要功能', exact: true })
        .getByRole('link', { name: '聊天', exact: true });
      if (mobile) await enter.tap();
      else await enter.click();
      await expect(page.getByText('正在加载历史消息…', { exact: true })).toBeVisible();
      if (mobile) await draft.tap();
      else await draft.click();
      await checkFocus();
      release();
      const retry = page.getByRole('button', { name: '重试历史消息', exact: true });
      await expect(retry).toBeVisible();
      await checkFocus();
      fail = false;
      if (mobile) await retry.tap();
      else await retry.click();
      await expect(retry).toHaveCount(0);
      await draft.focus();
      await checkFocus();
    });
  }
