import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';
import { routeGiftActionTickets } from './gift-action-ticket-fixture';

test.setTimeout(60000);
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: available lucky bag badge stays in sync`, async ({ page }, info) => {
      await page.clock.install();
      const mobile = page.viewportSize()!.width <= 760;
      const act = async (target: Locator) => {
        if (mobile) await target.tap();
        else await target.click();
      };
      const future = Date.now() + 1800000;
      const bag = (id: string, joined = false) => ({
        id,
        name: `合成福袋${id}`,
        creatorName: '合成岛友',
        totalAmount: 50,
        winnerCount: 5,
        participantCount: 0,
        type: 1,
        status: 0,
        joined,
        drawTime: future,
      });
      let bags = [
        bag('a'),
        bag('a'),
        bag('b'),
        bag('joined', true),
        { ...bag('drawn'), status: 1 },
        { ...bag('expired'), drawTime: Date.now() - 1000 },
      ];
      let failed = false;
      let reads = 0;
      let joins = 0;
      let finishFailedRead!: () => void;
      const failedRead = new Promise<void>((resolve) => {
        finishFailedRead = resolve;
      });
      const fixture = await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/luckybag/active', async (route) => {
          reads++;
          if (failed) await failedRead;
          await route.fulfill({
            json: failed
              ? { code: 50001, message: '合成福袋列表读取失败' }
              : { code: 0, data: bags },
          });
        });
      });
      await page.route('**/api/luckybag/detail?*', (route) => {
        const id = new URL(route.request().url()).searchParams.get('luckyBagId');
        const item = bags.find((value) => value.id === id);
        return route.fulfill({
          json: item ? { code: 0, data: item } : { code: 40400, message: '合成福袋已结束' },
        });
      });
      const consumeTicket = await routeGiftActionTickets(page, 'luckybag/join');
      await page.route('**/api/luckybag/join?*', (route) => {
        consumeTicket(route.request());
        joins++;
        bags = bags.map((item) =>
          item.id === 'a' ? { ...item, joined: true, participantCount: 1 } : item,
        );
        return route.fulfill({ json: { code: 0, data: true } });
      });
      await page.route('https://oss.yucoder.cn/moyu/fudai.jpg', (route) => route.abort());
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('数量角标不影响草稿');
      fixture.push('101', '合成新福袋[luckybag]a[/luckybag]');
      const launcher = page.getByRole('button', { name: '进行中的福袋', exact: true });
      const composer = page.getByRole('region', { name: '群聊输入区' });
      const messages = page.getByRole('region', { name: '群聊实时消息' });
      await expect(composer.getByRole('button', { name: '进行中的福袋' })).toHaveCount(0);
      const badge = launcher.locator('[data-lucky-bag-count]');
      await expect(badge).toHaveText('2');
      await expect(launcher).toHaveAttribute('title', '2 个福袋可参与');
      const bounds = (await launcher.boundingBox())!,
        badgeBounds = (await badge.boundingBox())!;
      const inRibbon = skin.id === 'wps' && !mobile;
      const topContent = skin.id === 'wps' ? composer : messages;
      const workspace = page.locator('main#main-content');
      expect((await topContent.boundingBox())!.y - (await workspace.boundingBox())!.y).toBeLessThan(
        2,
      );
      if (inRibbon) {
        const office = page.getByRole('img', { name: /WPS 办公工具外观示意/ });
        const officeBounds = (await office.boundingBox())!;
        const account = (await page.getByRole('button', { name: '用户菜单' }).boundingBox())!;
        expect(bounds.x).toBeGreaterThanOrEqual(account.x + account.width);
        expect(bounds.x + bounds.width).toBeLessThanOrEqual(officeBounds.x);
        expect(bounds.y).toBeGreaterThanOrEqual(officeBounds.y);
        expect(bounds.y + bounds.height).toBeLessThanOrEqual(officeBounds.y + officeBounds.height);
      } else {
        const header = page.locator('header').filter({ has: launcher });
        await expect(header.getByRole('button', { name: '群聊详情' })).toBeInViewport();
        const details = (await header.getByRole('button', { name: '群聊详情' }).boundingBox())!;
        expect(Math.abs(bounds.y - details.y)).toBeLessThan(1);
        if (mobile && skin.id !== 'moyu-island') {
          const title = header.getByRole('heading', { level: 1 });
          expect(await title.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
        }
      }
      expect(bounds.width).toBeGreaterThanOrEqual(44);
      expect(bounds.height).toBeGreaterThanOrEqual(44);
      expect(badgeBounds.x).toBeGreaterThanOrEqual(bounds.x);
      expect(badgeBounds.x + badgeBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width + 1);
      await launcher.press('Tab');
      await page.keyboard.press('Shift+Tab');
      await expect(launcher).toBeFocused();
      await expect(launcher).toHaveCSS('outline-style', 'solid');
      await page.screenshot({ path: info.outputPath('available-badge.png') });
      const before = reads;
      fixture.push('102', '普通聊天消息');
      await page.waitForTimeout(250);
      expect(reads).toBe(before);
      if (mobile) await act(page.getByRole('link', { name: '返回热榜', exact: true }));
      await act(
        page.getByRole('button', { name: '切换主题', exact: true }).filter({ visible: true }),
      );
      const picker = page.getByRole('dialog', { name: '主题模式' });
      await act(
        picker.getByRole('button', {
          name: mode === 'light' ? '暗夜模式' : '明亮模式',
          exact: true,
        }),
      );
      await act(
        picker.getByRole('button', {
          name: skin.id === 'wps' ? '微信绿' : 'WPS 表格',
          exact: true,
        }),
      );
      await page.keyboard.press('Escape');
      if (mobile) {
        await act(
          page
            .getByRole('navigation', { name: '主要功能', exact: true })
            .getByRole('link', { name: '聊天', exact: true }),
        );
      }
      await expect(badge).toHaveText('2');
      expect(reads).toBe(before);
      await act(launcher);
      const list = page.getByRole('dialog', { name: '进行中的福袋', exact: true });
      const listCard = list.getByRole('button', { name: '查看福袋：合成福袋a', exact: true });
      await act(listCard);
      const detail = page.getByRole('dialog', { name: '福袋详情', exact: true });
      await act(detail.getByRole('button', { name: '参与福袋', exact: true }));
      await expect(detail.getByRole('status').filter({ hasText: '参与成功' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(listCard).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(launcher).toBeFocused();
      await expect(badge).toHaveText('1');
      expect(joins).toBe(1);
      expect(reads).toBe(before);
      failed = true;
      await act(launcher);
      await act(list.getByRole('button', { name: '刷新列表' }));
      await expect(list.getByRole('status')).toContainText('福袋列表加载中');
      finishFailedRead();
      await expect(list.getByRole('alert')).toContainText('合成福袋列表读取失败');
      // A failed read retains the known count and cards.
      await page.keyboard.press('Escape');
      await expect(badge).toHaveText('1');
      failed = false;
      bags = Array.from({ length: 100 }, (_, index) => bag(`large-${index}`));
      await act(launcher);
      await act(list.getByRole('button', { name: '重试列表' }));
      await expect(list.getByRole('button', { name: '查看福袋：合成福袋large-0' })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(badge).toHaveText('99+');
      await expect(launcher).toHaveAttribute('title', '100 个福袋可参与');
      bags = [];
      await act(launcher);
      await act(list.getByRole('button', { name: '刷新列表' }));
      await expect(list.getByText('暂无进行中的福袋，可以发送一个邀请岛友参与。')).toBeVisible();
      await page.keyboard.press('Escape');
      const now = await page.evaluate(() => Date.now());
      bags = [{ ...bag('short'), drawTime: now + 20_000 }];
      const beforeShort = reads;
      fixture.broadcast({
        id: '105',
        content: '创建了一个福袋[luckybag]short[/luckybag]',
        sender: { id: '-1', name: '合成摸鱼助手' },
        timestamp: now,
      });
      await expect(badge).toHaveText('1');
      await page.clock.fastForward(20_100);
      await expect(badge).toHaveCount(0);
      expect(reads).toBe(beforeShort);
      await expect(draft).toHaveText('数量角标不影响草稿');
      expect(fixture.stats().connections).toBe(1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
