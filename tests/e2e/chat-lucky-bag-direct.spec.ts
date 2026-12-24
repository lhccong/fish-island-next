import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { expectNoPageOverflow, setupChatMenu } from './chat-menu-fixture';
import { routeGiftActionTickets } from './gift-action-ticket-fixture';

test.setTimeout(60000);
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: join directly from a chat message`, async ({ page }, info) => {
      const mobile = page.viewportSize()!.width <= 760;
      const fixture = await setupChatMenu(page, skin.id, mode);
      const bag = {
        id: 'direct',
        name: '快来参与福袋吧',
        creatorName: '合成岛友',
        totalAmount: 100,
        winnerCount: 10,
        participantCount: 2,
        type: 1,
        status: 0,
        joined: false,
        drawTime: Date.now() + 180000,
      };
      await page.route('https://oss.yucoder.cn/moyu/fudai.jpg', (route) => route.abort());
      await page.route('**/api/luckybag/detail?*', (route) => {
        const id = new URL(route.request().url()).searchParams.get('luckyBagId');
        const data = id === bag.id ? bag : { ...bag, id, joined: false, status: 2 };
        return route.fulfill({ json: { code: 0, data } });
      });
      const consumeTicket = await routeGiftActionTickets(page, 'luckybag/join');
      let joins = 0;
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/luckybag/join?*', async (route) => {
        consumeTicket(route.request());
        expect(new URL(route.request().url()).searchParams.get('luckyBagId')).toBe(bag.id);
        if (++joins === 1) {
          await pending;
          return route.fulfill({ json: { code: 50001, message: '参与失败，请重试' } });
        }
        bag.joined = true;
        bag.participantCount++;
        return route.fulfill({ json: { code: 0, data: true } });
      });
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('保留草稿');
      fixture.push('901', '合成岛友创建了一个福袋快来参加吧[luckybag]direct[/luckybag]');
      const card = page.locator('[data-message-id="901"] [data-lucky-bag]');
      const details = card.getByRole('button', { name: '查看福袋：快来参与福袋吧' });
      const dialog = page.getByRole('dialog', { name: '福袋详情' });
      const join = card.getByRole('button', { name: '直接参与' });
      const badge = page.locator('[data-lucky-bag-count]');
      await expect(join).toBeInViewport();
      await expect(badge).toHaveText('1');
      const capture = async (state: string) => {
        await expectNoPageOverflow(page);
        expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        await card.screenshot({ path: info.outputPath(state + '.png') });
      };
      await capture('ready');
      expect((await join.boundingBox())!.height).toBe(mobile ? 44 : 32);
      if (!mobile) await join.hover();
      await details.press('Tab');
      await expect(join).toBeFocused();
      await expect(join).toHaveCSS('outline-style', 'solid');
      if (mobile) await join.tap();
      else await join.press('Enter');
      const loading = card.getByRole('button', { name: '参与中' });
      await expect(loading).toBeDisabled();
      await expect(loading.locator('[data-loading-indicator="compact"]')).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await capture('pending');
      release();
      await expect(card.getByRole('alert')).toContainText('参与失败');
      await expect(join).toBeEnabled();
      await capture('failure');
      if (mobile) await join.tap();
      else await join.click();
      await expect(card).toContainText('100 积分 · 已参与');
      await expect(card.getByRole('alert')).toHaveCount(0);
      await expect(join).toHaveCount(0);
      await expect(badge).toHaveCount(0);
      await expect(dialog).toHaveCount(0);
      await capture('joined');
      if (mobile) await details.tap();
      else await details.click();
      await expect(dialog.getByRole('button', { name: '已参与' })).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(details).toBeFocused();
      fixture.push('902', '[luckybag]expired[/luckybag]');
      const expired = page.locator('[data-message-id="902"] [data-lucky-bag]');
      await expect(expired).toContainText('已过期');
      await expect(expired.getByRole('button', { name: '直接参与' })).toHaveCount(0);
      await expect(draft).toHaveText('保留草稿');
      expect(joins).toBe(2);
      expect(fixture.stats().connections).toBe(1);
    });
  }
