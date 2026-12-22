import { expect, test, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { enterFloatingChat, setupChatMenu } from './chat-menu-fixture';
test.setTimeout(60000);
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: own repeat stays aligned as participants wrap`, async ({
      page,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const push = (id: number, senderId: string) =>
        fixture.broadcast({
          id: String(id),
          content: '一起出发',
          bubbleId: 'berry-cat-paw',
          sender: { id: senderId, name: '合成岛友' },
          timestamp: 1794530000000 + id,
        });
      const row = (id: number) => page.locator(`[data-message-id="${id}"]`);
      const bubble = (id: number) => row(id).getByRole('group', { name: '合成岛友的消息' });
      push(1, '123');
      await expect(bubble(1)).toBeVisible();
      const original = (await bubble(1).boundingBox())!;
      const right = original.x + original.width;
      const checkButton = async (id: number) => {
        const button = row(id).getByRole('button', { name: '加一复读' });
        await expect(button).toBeInViewport();
        const box = (await bubble(id).boundingBox())!;
        const control = (await button.boundingBox())!;
        expect(box.width).toBeCloseTo(original.width, 1);
        expect(box.x + box.width).toBeCloseTo(right, 1);
        if (skin.id === 'wps') expect(control.y).toBeGreaterThanOrEqual(box.y + box.height);
        else expect(control.x + control.width).toBeLessThanOrEqual(box.x);
      };
      push(2, '123');
      await checkButton(2);
      for (let id = 3; id <= 11; id++) push(id, String(400 + id));
      const people = row(1).getByRole('list', { name: '复读参与者' });
      await expect(people.getByRole('listitem')).toHaveCount(10);
      await checkButton(1);
      await row(1).screenshot({ path: info.outputPath('own-repeat.png'), animations: 'disabled' });
      if (skin.id !== 'wps') {
        const ends = await people.getByRole('listitem').evaluateAll((items) => {
          const lines = new Map<number, number>();
          for (const item of items) {
            const rect = item.getBoundingClientRect();
            lines.set(rect.top, rect.right);
          }
          return [...lines.values()];
        });
        for (const end of ends) expect(end).toBeCloseTo(right, 1);
      }
      expect(await row(1).evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const repeat = row(1).getByRole('button', { name: '加一复读' });
      await page.route('**/api/chat/message/send', (route) =>
        route.fulfill({ json: { code: 50001, message: '合成复读失败' } }),
      );
      if (page.viewportSize()!.width <= 760) await repeat.tap();
      else {
        await repeat.hover();
        await repeat.focus();
        await page.keyboard.press('Enter');
      }
      await expect(page.getByRole('button', { name: '重试发送' })).toBeVisible();
      await checkButton(1);
    });

    test(`${skin.id} ${mode}: direct repeat, merge, titles, retry, revoke and layout`, async ({
      page,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const draft = page.getByRole('textbox', { name: '消息草稿', includeHidden: true });
      await draft.fill('保留独立草稿');
      const commands: Record<string, string>[] = [];
      let held: Route | undefined;
      await page.route('**/api/chat/message/send', (route) => {
        commands.push(route.request().postDataJSON() as Record<string, string>);
        held = route;
      });
      const body = '摩西摩西';
      const bubble = (id: string) =>
        page.locator(`[data-message-id="${id}"]`).getByRole('group', { name: /的消息$/ });
      const push = (id: string, senderId: string) =>
        fixture.broadcast({
          id,
          content: body,
          sender: { id: senderId, name: `合成岛友${senderId}`, titleId: 7 },
          timestamp: 1794530000000 + Number(id),
        });
      push('1', '456');
      await expect(bubble('1')).toBeVisible();
      await expect(page.getByRole('button', { name: '加一复读' })).toHaveCount(0);
      const originalBubble = (await bubble('1').boundingBox())!;
      const worksheet = skin.id === 'wps';
      push('2', '789');
      const repeat = page.getByRole('button', { name: '加一复读', exact: true });
      await expect(repeat).toBeVisible();
      const buttonBox = await repeat.boundingBox();
      expect(buttonBox!.height).toBeGreaterThanOrEqual(44);
      expect(buttonBox!.width).toBeGreaterThanOrEqual(44);
      const bubbleBox = (await bubble('2').boundingBox())!;
      expect(bubbleBox.width).toBeCloseTo(originalBubble.width, 1);
      if (worksheet) expect(buttonBox!.y).toBeGreaterThanOrEqual(bubbleBox.y + bubbleBox.height);
      else expect(buttonBox!.x).toBeGreaterThanOrEqual(bubbleBox.x + bubbleBox.width);
      if (page.viewportSize()!.width <= 760) await repeat.tap();
      else {
        await repeat.focus();
        await page.keyboard.press('Enter');
      }
      await expect.poll(() => commands.length).toBe(1);
      expect(commands[0]!.content).toBe(body);
      expect(commands[0]!.quotedMessageId).toBeUndefined();
      await expect(draft).toHaveText('保留独立草稿');
      await expect(page.getByRole('button', { name: '复读发送中' })).toBeDisabled();
      await held!.fulfill({ json: { code: 50001, message: '合成复读失败' } });
      await expect(page.getByRole('button', { name: '重试发送' })).toBeVisible();
      await expect(page.getByRole('group', { name: '连续复读：3条', exact: true })).toHaveCount(0);
      await page.getByRole('button', { name: '重试发送' }).click();
      await expect.poll(() => commands.length).toBe(2);
      expect(commands[1]).toEqual(commands[0]);
      const canonical = {
        id: '3',
        content: body,
        clientMessageId: commands[1]!.clientMessageId,
        sender: { id: '123', name: '本人合成', titleId: 7 },
        timestamp: Date.now(),
      };
      await held!.fulfill({ json: { code: 0, data: { message: canonical } } });
      fixture.broadcast(canonical);
      await expect(page.getByRole('group', { name: '连续复读：3条', exact: true })).toBeVisible();
      await expect(page.locator('[data-message-id]')).toHaveCount(1);
      await expect(
        page.getByRole('list', { name: '复读参与者' }).getByRole('listitem'),
      ).toHaveCount(3);
      const participants = page.getByRole('list', { name: '复读参与者' });
      await expect(participants).toHaveText('合合本');
      await expect(participants.getByRole('listitem').first()).toHaveAttribute(
        'title',
        worksheet ? '合成岛友456' : '合成岛友456：电玩少女',
      );
      await expect(page.getByRole('button', { name: /展开复读消息|收起复读消息/ })).toHaveCount(0);
      const strip = await participants.boundingBox();
      const mergedBubble = (await bubble('1').boundingBox())!;
      expect(mergedBubble.width).toBeCloseTo(originalBubble.width, 1);
      expect(strip!.height).toBe(32);
      const stripGap = strip!.y - (mergedBubble.y + mergedBubble.height);
      expect(stripGap).toBeGreaterThanOrEqual(0);
      expect(stripGap).toBeLessThanOrEqual(worksheet ? 10 : 5);
      await expect
        .poll(() =>
          participants.locator('li > span > span').evaluateAll((els) =>
            els.map((el) => ({
              width: el.getBoundingClientRect().width,
              height: el.getBoundingClientRect().height,
            })),
          ),
        )
        .toEqual(Array.from({ length: 3 }, () => ({ width: 20, height: 20 })));
      await page.screenshot({ path: info.outputPath('merged.png') });
      const originalViewport = page.viewportSize()!;
      if (originalViewport.width <= 760) await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('button', { name: '切换主题', exact: true }).click();
      const picker = page.getByRole('dialog', { name: '主题模式' });
      await picker
        .getByRole('button', { name: mode === 'light' ? '暗夜模式' : '明亮模式', exact: true })
        .click();
      const other = builtinSkins.find((item) => item.id !== skin.id)!;
      await picker.getByRole('button', { name: other.name, exact: true }).click();
      await expect(
        page.getByRole('group', { name: '连续复读：3条', exact: true, includeHidden: true }),
      ).toBeVisible();
      await expect(draft).toHaveText('保留独立草稿');
      await picker.getByRole('button', { name: skin.name, exact: true }).click();
      await picker
        .getByRole('button', { name: mode === 'light' ? '明亮模式' : '暗夜模式', exact: true })
        .click();
      await picker.getByRole('button', { name: '关闭主题弹窗' }).click();
      if (originalViewport.width <= 760) await page.setViewportSize(originalViewport);
      await expect(page.getByRole('group', { name: '连续复读：3条', exact: true })).toBeVisible();
      await expect(draft).toHaveText('保留独立草稿');

      const overflow = await page
        .locator('[data-message-id], [aria-label="复读参与者"], [aria-label="群聊消息区"]')
        .evaluateAll((els) => els.some((el) => el.scrollWidth > el.clientWidth + 1));
      expect(overflow).toBe(false);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await expect(draft).toHaveText('保留独立草稿');
      fixture.revoke('2');
      await expect(page.getByRole('group', { name: '连续复读：3条', exact: true })).toHaveCount(0);
      await expect(page.locator('[data-message-id]')).toHaveCount(3);
      await expect(page.getByText('消息已撤回', { exact: true })).toBeVisible();
      expect(fixture.stats().connections).toBe(1);
      expect(fixture.stats().historyRequests).toBe(1);
      const checkLongRepeat = async (id: number, self = false) => {
        const firstId = String(id);
        const secondId = String(id + 1);
        const content = `https://synthetic.test/${firstId}/${'long-path'.repeat(40)}`;
        fixture.push(firstId, content, self);
        await expect(bubble(firstId)).toBeVisible();
        const plain = (await bubble(firstId).boundingBox())!;
        fixture.push(secondId, content, self);
        const longRow = page.locator(`[data-message-id="${secondId}"]`);
        await expect(longRow.getByRole('button', { name: '加一复读' })).toBeInViewport();
        const withRepeat = (await bubble(secondId).boundingBox())!;
        expect(withRepeat.width).toBeCloseTo(plain.width, 1);
        expect(withRepeat.height).toBeCloseTo(plain.height, 1);
        expect(await longRow.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      };
      await checkLongRepeat(1799999999991);

      await enterFloatingChat(page);
      const presentation = page.getByRole('combobox', { name: '小窗显示模式', exact: true });
      await expect(presentation).toHaveText('聊天气泡');
      await checkLongRepeat(1799999999993, true);
      await presentation.click();
      await page.getByRole('option', { name: 'Excel 模式', exact: true }).click();
      await expect(presentation).toHaveText('Excel 模式');
      await checkLongRepeat(1799999999995);
    });
  }
