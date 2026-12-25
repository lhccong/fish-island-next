import { expect, test, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';
import { confirmRevoke, openMessageActions } from './chat-message-actions';

test.setTimeout(60000);
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: message menu actions and focus`, async ({ page }, info) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      const fixture = await setupChatMenu(page, skin.id, mode);
      const sends: Record<string, string>[] = [];
      let held: Route | undefined;
      await page.route('**/api/chat/message/send', (route) => {
        sends.push(route.request().postDataJSON() as Record<string, string>);
        held = route;
      });
      const mobile = page.viewportSize()!.width <= 760;
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('原有草稿');
      fixture.push('1', '本人原文', true);
      fixture.push('2', '岛友原文');
      const own = page.locator('[data-message-id="1"]').getByRole('group');
      await expect(own).toBeVisible({ timeout: 15000 });
      await own.scrollIntoViewIfNeeded();
      if (mobile) {
        const touch = await page.context().newCDPSession(page);
        const box = (await own.boundingBox())!;
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
        });
        await expect(page.getByRole('menu')).toBeVisible();
        await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await touch.detach();
      } else {
        await own.focus();
        await own.press('Shift+F10');
      }
      let menu = page.getByRole('menu');
      await expect(menu).toBeVisible();
      expect(await menu.getByRole('menuitem').allTextContents()).toEqual([
        '戳一戳',
        '设置备注',
        '复制',
        '引用',
        '@TA',
        '复读机',
        '撤回',
      ]);
      const bounds = (await menu.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.y).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(page.viewportSize()!.width);
      expect(bounds.y + bounds.height).toBeLessThanOrEqual(page.viewportSize()!.height);
      if (!mobile) await menu.getByRole('menuitem', { name: '撤回', exact: true }).hover();
      await page.screenshot({ path: info.outputPath('menu.png') });
      await page.keyboard.press('Escape');
      await expect(menu).toHaveCount(0);
      await expect(own).toBeFocused();
      const select = async (id: string, label: string) => {
        menu = await openMessageActions(page, id, id === '1' ? 'start' : 'end');
        const item = menu.getByRole('menuitem', { name: label, exact: true });
        if (mobile) await item.tap();
        else await item.click();
        await expect(menu).toHaveCount(0);
      };
      await select('1', '复制');
      await expect.poll(fixture.clipboardText).toBe('本人原文');
      await expect(page.getByText('已复制消息文字或图片链接', { exact: true })).toHaveCount(0);
      menu = await openMessageActions(page, '2');
      expect(await menu.getByRole('menuitem').allTextContents()).toEqual([
        '戳一戳',
        '举报',
        '加入黑名单',
        '设置备注',
        '复制',
        '引用',
        '@TA',
        '复读机',
      ]);
      await page.keyboard.press('Escape');
      await fixture.failClipboard(true);
      await select('2', '复制');
      await expect(
        page.getByText('复制失败，请选中消息文字后手动复制', { exact: true }),
      ).toHaveCount(0);
      await fixture.failClipboard(false);
      await select('2', '引用');
      const quote = page.getByRole('region', { name: '引用消息', exact: true });
      await expect(quote).toContainText('岛友原文');
      await expect(draft).toHaveText('原有草稿');
      await expect(draft).toBeFocused();
      await select('2', '@TA');
      await expect(draft).toHaveText('原有草稿 @合成岛友 ');
      await expect(draft).toBeFocused();
      await select('2', '复读机');
      const prepared = '原有草稿 @合成岛友 ';
      await expect(draft).toHaveText(prepared);
      await expect(quote).toContainText('岛友原文');
      await expect(page.locator('[data-message-id="2"]').getByRole('group')).toBeFocused();
      await expect.poll(() => sends.length).toBe(1);
      expect(sends[0]!.content).toBe('岛友原文');
      expect(sends[0]!.quotedMessageId).toBeUndefined();
      await select('2', '复读机');
      await expect(page.getByText('复读未提交，请处理待发送消息后重试')).toHaveCount(0);
      expect(sends).toHaveLength(1);
      await held!.fulfill({ json: { code: 50001, message: '合成复读失败' } });
      await expect(page.getByRole('button', { name: '重试发送' })).toBeVisible();
      await expect(draft).toHaveText(prepared);
      await page.getByRole('button', { name: '重试发送' }).click();
      await expect.poll(() => sends.length).toBe(2);
      expect(sends[1]).toEqual(sends[0]);
      await held!.fulfill({
        json: {
          code: 0,
          data: {
            message: {
              id: '20',
              content: sends[1]!.content,
              clientMessageId: sends[1]!.clientMessageId,
              sender: { id: '123', name: '本人合成' },
              timestamp: Date.now(),
            },
          },
        },
      });
      await expect(page.getByRole('button', { name: '重试发送' })).toHaveCount(0);
      await expect(draft).toHaveText(prepared);
      await expect(page.getByRole('button', { name: '发送', exact: true })).toBeEnabled();
      expect(fixture.stats().commands.filter((command) => command.type === 2)).toHaveLength(0);
      await page.screenshot({ path: info.outputPath('draft.png') });
      if (!mobile) {
        await page.getByRole('button', { name: '切换主题', exact: true }).click();
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker
          .getByRole('button', { name: mode === 'light' ? '暗夜模式' : '明亮模式', exact: true })
          .click();
        await picker
          .getByRole('button', { name: skin.id === 'wps' ? '微信绿' : 'WPS 表格', exact: true })
          .click();
        await picker.getByRole('button', { name: skin.name, exact: true }).click();
        await picker
          .getByRole('button', { name: mode === 'light' ? '明亮模式' : '暗夜模式', exact: true })
          .click();
        await picker.getByRole('button', { name: '关闭主题弹窗', exact: true }).click();
        await expect(draft).toHaveText(prepared);
        await expect(quote).toContainText('岛友原文');
      }
      fixture.revoke('2');
      await expect(quote).toContainText('引用消息已撤回');
      await expect(quote).not.toContainText('岛友原文');
      await page.getByRole('button', { name: '取消引用', exact: true }).click();
      await expect(quote).toHaveCount(0);
      await expect(draft).toHaveText(prepared);
      expect(fixture.stats()).toMatchObject({ connections: 1, historyRequests: 1 });
      await page.evaluate(() => window.dispatchEvent(new Event('offline')));
      await expect(page.getByRole('status', { name: '聊天室连接状态', exact: true })).toHaveText(
        '网络已离线，恢复网络后自动连接',
      );
      menu = await openMessageActions(page, '1', 'start');
      await expect(menu.getByRole('menuitem', { name: '撤回', exact: true })).toHaveAttribute(
        'aria-disabled',
        'true',
      );
      await page.keyboard.press('Escape');
      await page.evaluate(() => window.dispatchEvent(new Event('online')));
      await expect(page.getByRole('status', { name: '聊天室连接状态', exact: true })).toHaveText(
        '已连接 · HTTP 发送 / 实时接收',
      );
      await select('1', '撤回');
      const dialog = page.getByRole('dialog', { name: '撤回消息', exact: true });
      const cancel = dialog.getByRole('button', { name: '取消', exact: true });
      const confirm = dialog.getByRole('button', { name: '确认撤回', exact: true });
      await expect(cancel).toBeFocused();
      await expect(dialog).toBeInViewport({ ratio: 1 });
      expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      for (const button of [cancel, confirm]) {
        await expect(button).toHaveCSS('height', mobile ? '44px' : '32px');
        await expect(button).toHaveCSS('font-size', mobile ? '14px' : '13px');
      }
      if (!mobile) await confirm.hover();
      await page.screenshot({ path: info.outputPath('revoke-confirmation.png') });
      if (mobile) await cancel.tap();
      else await cancel.click();
      await expect(dialog).toHaveCount(0);
      await expect(own).toBeFocused();
      await expect(own).toHaveText('本人原文');
      await expect(draft).toHaveText(prepared);
      expect(fixture.stats().commands.filter((command) => command.type === 2)).toHaveLength(0);
      await select('1', '撤回');
      await confirmRevoke(page);
      await expect(page.locator('[data-message-id="1"]')).toContainText('等待撤回确认…');
      await expect(own).toContainText('本人原文');
      menu = await openMessageActions(page, '1', 'start');
      await expect(
        menu.getByRole('menuitem', { name: '等待撤回确认…', exact: true }),
      ).toHaveAttribute('aria-disabled', 'true');
      await page.keyboard.press('Escape');
      fixture.revoke('1');
      await expect(own).toContainText('你撤回了一条消息');
      await expect(own).not.toContainText('本人原文');
      await expect(own).toBeFocused();
      await expect(own).not.toHaveAttribute('aria-haspopup');
      const reedit = own.getByRole('button', { name: '重新编辑', exact: true });
      await expect(reedit).toBeVisible();
      await expect(page.getByRole('button', { name: '重新编辑' })).toHaveCount(1);
      await reedit.scrollIntoViewIfNeeded();
      await page.screenshot({ path: info.outputPath('reedit.png') });
      if (mobile) {
        expect(
          await reedit.evaluate((el) => parseFloat(getComputedStyle(el, '::before').height)),
        ).toBeGreaterThanOrEqual(44);
        await reedit.tap();
      } else {
        await reedit.hover();
        await expect(reedit).toHaveCSS('text-decoration-line', 'underline');
        await own.press('Tab');
        await expect(reedit).toBeFocused();
        await reedit.press('Enter');
      }
      await expect(draft).toBeFocused();
      await page.keyboard.insertText('补充');
      expect(await draft.textContent()).toBe(prepared + '\n本人原文补充');
      expect(sends).toHaveLength(2);
      fixture.push('3', '[img]https://menu.test/image.png[/img]');
      await select('3', '复制');
      await expect.poll(fixture.clipboardText).toBe('https://menu.test/image.png');
      expect(fixture.stats().commands.filter((command) => command.type === 2)).toEqual([
        { type: 2, userId: -1, data: { type: 'userMessageRevoke', content: '1' } },
      ]);
      expect(fixture.stats()).toMatchObject({ connections: 2, historyRequests: 1 });
      const scroll = page.getByRole('region', { name: '群聊消息区', exact: true });
      expect(await scroll.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
        true,
      );
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(draft).toHaveText(prepared + '\n本人原文补充');
      expect(errors).toEqual([]);
    });
  }
