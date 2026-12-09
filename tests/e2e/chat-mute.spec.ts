import { expect, test, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { enterFloatingChat, setupChatMenu } from './chat-menu-fixture';

test.setTimeout(60_000);
test.use({ serviceWorkers: 'block' });

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: mute feedback, countdown and retry`, async ({ page }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      await page.clock.install();
      const composer = page.getByRole('region', { name: '群聊输入区', exact: true });
      const draft = composer.getByRole('textbox', { name: '消息草稿' });
      const send = composer.getByRole('button', { name: '发送', exact: true });
      const notice = composer.getByRole('alert').filter({ hasText: '你已被禁言' });
      const timer = composer.getByRole('timer', { name: '禁言剩余时间' });
      const retry = page.getByRole('button', { name: '重试发送', exact: true });
      const activate = (control: typeof send) =>
        page.viewportSize()!.width <= 760 ? control.tap() : control.click();
      const clientIds: string[] = [];
      let muteLookup: Route | undefined;
      let response = 'muted';
      await page.route('**/api/user/mute/info?*', (route) => {
        expect(new URL(route.request().url()).searchParams.get('userId')).toBe('123');
        muteLookup = route;
      });
      await page.route('**/api/chat/message/send', (route) => {
        const { clientMessageId, content } = route.request().postDataJSON() as {
          clientMessageId: string;
          content: string;
        };
        clientIds.push(clientMessageId);
        if (response === 'offline') return route.abort('internetdisconnected');
        if (response === 'muted')
          return route.fulfill({
            json: { code: 40300, message: '你已被禁言，暂时无法发送消息' },
          });
        return route.fulfill({
          json: {
            code: 0,
            data: {
              message: {
                id: '1794530000001',
                content,
                clientMessageId,
                sender: { id: '123', name: '本人合成' },
                timestamp: 1794530000001,
              },
            },
          },
        });
      });
      await expect(notice).toHaveCount(0);
      await draft.fill('禁言期间的合成消息');
      await activate(send);
      await expect(notice).toBeVisible();
      await expect(composer.getByText('正在读取剩余时间…')).toBeVisible();
      await expect(retry).toHaveAccessibleDescription('你已被禁言，暂时无法发送消息');
      await expect.poll(() => Boolean(muteLookup)).toBe(true);
      await muteLookup!.abort();
      muteLookup = undefined;
      await expect(composer.getByText('暂时无法获取剩余时间')).toBeVisible();
      await activate(retry);
      await expect.poll(() => Boolean(muteLookup)).toBe(true);
      await muteLookup!.fulfill({
        json: { code: 0, data: { isMuted: true, remainingTime: '您已被禁言，剩余时间1分钟5秒' } },
      });
      await expect(timer).toHaveText(/剩余 00:01:0[45-6]/);
      expect(await composer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
      await page.screenshot({ path: info.outputPath('mute-countdown.png') });
      await draft.fill('下一条草稿');
      await page.clock.fastForward(20_000);
      await expect(timer).toHaveText(/剩余 00:00:4[0-6]/);
      await page.clock.fastForward(55_000);
      await expect(notice).toHaveCount(0);
      expect(clientIds).toHaveLength(2);

      response = 'sent';
      await activate(retry);
      await expect(page.locator('[data-delivery="sent"]')).toHaveCount(1);
      await expect(draft).toHaveText('下一条草稿');
      expect(clientIds.slice(0, 3)).toEqual(Array(3).fill(clientIds[0]));

      response = 'offline';
      await activate(send);
      await expect(retry).toHaveAccessibleDescription('发送未确认，请检查网络后重试');
      await expect(notice).toHaveCount(0);
      expect(fixture.stats().connections).toBe(1);
    });
  }

test('mute feedback in floating chat and standalone Excel', async ({ page }) => {
  const fixture = await setupChatMenu(page, 'wechat', 'dark');
  let checks = 0;
  await page.route('**/api/user/mute/info?*', (route) => {
    checks++;
    return route.fulfill({ json: { code: 0, data: { isMuted: true, remainingTime: '2分钟' } } });
  });
  await page.route('**/api/chat/message/send', (route) =>
    route.fulfill({ json: { code: 40300, message: '你已被禁言，暂时无法发送消息' } }),
  );
  const composer = page.getByRole('region', { name: '群聊输入区', exact: true });
  const draft = composer.getByRole('textbox', { name: '消息草稿' });
  const send = composer.getByRole('button', { name: '发送', exact: true });
  const timer = composer.getByRole('timer', { name: '禁言剩余时间' });
  await draft.fill('合成消息');
  if (page.viewportSize()!.width <= 760) await send.tap();
  else await draft.press('Enter');
  await expect(timer).toBeVisible();
  await draft.fill('小窗保留的草稿');
  if (page.viewportSize()!.width > 760) {
    await page.getByRole('button', { name: '切换主题', exact: true }).click();
    const picker = page.getByRole('dialog', { name: '主题模式', exact: true });
    await picker.getByRole('button', { name: '飞书蓝', exact: true }).click();
    await picker.getByRole('button', { name: '明亮模式', exact: true }).click();
    await picker.getByRole('button', { name: '关闭主题弹窗', exact: true }).click();
    await expect(timer).toBeVisible();
    await expect(draft).toHaveText('小窗保留的草稿');
  }
  await enterFloatingChat(page);
  await expect(timer).toBeVisible();
  await page.getByRole('combobox', { name: '小窗显示模式', exact: true }).click();
  await page.getByRole('option', { name: 'Excel 模式', exact: true }).click();
  await expect(timer).toBeVisible();
  await expect(draft).toHaveText('小窗保留的草稿');
  expect(await composer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  expect(fixture.stats().connections).toBe(1);
  expect(checks).toBe(1);

  await page.goto('/chat/mini');
  await expect(page.getByRole('combobox', { name: '小窗显示模式', exact: true })).toHaveText(
    'Excel 模式',
  );
  await draft.fill('独立小窗的合成消息');
  if (page.viewportSize()!.width <= 760) await send.tap();
  else await draft.press('Enter');
  await expect(timer).toBeVisible();
  expect(checks).toBe(2);
  expect(await composer.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
});
