import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';
import { routeGiftActionTickets } from './gift-action-ticket-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    test(`${skin.id} ${mode}: submit a red packet answer with Enter`, async ({ page }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const mobile = page.viewportSize()!.width <= 760;
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const submitted: (string | null)[] = [];
      let releaseDetail!: () => void;
      let releaseGrab!: () => void;
      const pendingDetail = new Promise<void>((resolve) => {
        releaseDetail = resolve;
      });
      const pendingGrab = new Promise<void>((resolve) => {
        releaseGrab = resolve;
      });
      await page.route('**/api/redpacket/detail?*', async (route) => {
        await pendingDetail;
        await route.fulfill({
          json: { code: 0, data: { name: '合成题目', type: 3, status: 0, remainingCount: 2 } },
        });
      });
      const consumeTicket = await routeGiftActionTickets(page, 'redpacket/grab');
      await page.route('**/api/redpacket/grab?*', async (route) => {
        consumeTicket(route.request());
        const answer = new URL(route.request().url()).searchParams.get('answer');
        submitted.push(answer);
        await pendingGrab;
        await route.fulfill({
          json: answer === '鱼' ? { code: 0, data: 8 } : { code: 50000, message: '答案错误' },
        });
      });

      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('合成草稿');
      fixture.push('1', '[redpacket]rpc_quiz[/redpacket]');
      const card = page.locator('[data-message-id="1"] [data-red-packet]');
      const answer = card.getByRole('textbox', { name: '红包答案' });
      const submit = card.getByRole('button', { name: '提交答案' });
      await expect(card.getByText('红包加载中…')).toBeVisible();
      releaseDetail();
      await expect(submit).toBeEnabled();
      await expect(answer).toHaveAttribute('enterkeyhint', 'send');
      if (mobile) {
        await submit.tap();
        await expect(card).toContainText('请先输入答案');
        await answer.tap();
      }
      await answer.fill(' ');
      await answer.press('Enter');
      await expect(card).toContainText('请先输入答案');
      expect(submitted).toEqual([]);

      await answer.fill('错误');
      await answer.dispatchEvent('compositionstart');
      await answer.press('Enter');
      await answer.dispatchEvent('compositionend');
      await answer.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
      await answer.dispatchEvent('keydown', { key: 'Enter', keyCode: 229 });
      await expect(answer).toBeFocused();
      await expect(submit).toBeEnabled();
      expect(submitted).toEqual([]);
      await card.screenshot({ path: info.outputPath('answer-focused.png') });

      await answer.press('Enter');
      await expect(card.getByText('领取中…')).toBeVisible();
      await expect(answer).toBeDisabled();
      await page.keyboard.press('Enter');
      await expect.poll(() => submitted).toEqual(['错误']);
      releaseGrab();
      await expect(card).toContainText('答案错误');
      await expect(answer).toHaveValue('错误');
      await expect(submit).toBeEnabled();

      await answer.fill(' 鱼 ');
      await answer.press('Enter');
      await expect(card).toContainText('恭喜你抢到 8 积分！');
      await expect(answer).toBeDisabled();
      await expect(answer).toHaveValue('');
      await expect(card.getByRole('button', { name: '已领取' })).toBeDisabled();
      await expect(draft).toHaveText('合成草稿');
      expect(submitted).toEqual(['错误', '鱼']);
      expect(fixture.stats().connections).toBe(1);
      expect(
        await card.evaluate(
          (element) =>
            element.scrollWidth <= element.clientWidth &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    });
