import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { expectNoPageOverflow, setupChatMenu } from './chat-menu-fixture';
import { assertArea, expectLuckyBagDetailReady } from './lucky-bag-assertions';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: active bag list layout and navigation`, async ({ page }, info) => {
      const mobile = page.viewportSize()!.width <= 760;
      const act = (target: Locator) => (mobile ? target.tap() : target.click());
      const bags = Array.from({ length: 14 }, (_, i) => ({
        id: `bag-${i}`,
        name: i === 1 ? '很长的福袋名称'.repeat(7) : '快来参与福袋吧',
        creatorName: i === 1 ? '合成岛友'.repeat(20) : `岛友${i + 1}`,
        totalAmount: i % 2 ? 50 : 100,
        winnerCount: 5,
        participantCount: 8,
        type: 1,
        status: 0,
        joined: i % 3 === 1,
        drawTime: Date.now() + (i + 5) * 60000,
      }));
      let ready!: () => void;
      const gate = new Promise<void>((resolve) => {
        ready = resolve;
      });
      let reads = 0;
      await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('https://oss.yucoder.cn/moyu/fudai.jpg', (route) => route.abort());
        await page.route('**/api/luckybag/active', async (route) => {
          await gate;
          reads++;
          await route.fulfill({
            json:
              reads === 1
                ? { code: 50001, message: '列表读取失败' }
                : { code: 0, data: reads === 2 ? [] : bags },
          });
        });
        await page.route('**/api/luckybag/detail?*', (route) =>
          route.fulfill({ json: { code: 0, data: bags.at(-1) } }),
        );
      });
      const trigger = page.getByRole('button', { name: '进行中的福袋', exact: true });
      await act(trigger);
      const panel = page.getByRole('dialog', { name: '进行中的福袋' });
      const area = panel.getByRole('region', { name: '进行中的福袋列表' });
      const refresh = panel.getByRole('button', { name: '刷新列表' });
      const capture = async (name: string) => {
        await expectNoPageOverflow(page);
        expect(
          await panel.evaluate(
            (el) => el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight + 1,
          ),
        ).toBe(true);
        await panel.screenshot({ path: info.outputPath(name + '.png') });
      };
      await expect(area.getByRole('status')).toBeInViewport();
      await expect(refresh).toBeDisabled();
      await capture('loading');
      ready();
      await expect(area.getByRole('alert')).toHaveText('列表读取失败');
      await capture('error');
      await act(panel.getByRole('button', { name: '重试列表' }));
      await expect(area.getByText(/暂无进行中的福袋/)).toBeVisible();
      await capture('empty');
      await act(refresh);
      const rows = area.getByRole('button');
      await expect(rows).toHaveCount(bags.length);
      await expect(rows.first()).toContainText('100 积分');
      await expect(rows.nth(1)).toContainText('已参与');
      await expect(rows.first()).toContainText('开奖');
      await capture('top');
      await assertArea(area, mobile);
      const box = (await area.boundingBox())!;
      const row = (await rows.first().boundingBox())!;
      const inset = mobile ? 20 : 24;
      expect(row.x - box.x).toBeCloseTo(inset);
      expect(box.x + box.width - row.x - row.width).toBeCloseTo(inset);
      expect(row.y - box.y).toBeGreaterThanOrEqual(4);
      expect(row.height).toBeGreaterThanOrEqual(44);
      expect(row.height).toBeLessThan(90);
      expect((await rows.nth(1).boundingBox())!.height).toBe(row.height);
      await area.focus();
      await page.keyboard.press('Tab');
      await expect(rows.first()).toBeFocused();
      await expect(rows.first()).toHaveCSS('outline-style', 'solid');
      const bar = panel.locator('[data-orientation="vertical"]');
      if (mobile) {
        await expect(bar).toHaveCSS('visibility', 'hidden');
        const cdp = await page.context().newCDPSession(page);
        const x = box.x + box.width / 2,
          y = box.y + box.height - 32;
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
        for (let i = 1; i <= 6; i++) {
          await cdp.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - 25 * i }],
          });
          await page.waitForTimeout(45);
        }
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      } else {
        await rows.first().hover();
        await expect(bar).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 240);
      }
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await capture('middle');
      await refresh.focus();
      await page.keyboard.press('Shift+Tab');
      await expect(rows.last()).toBeFocused();
      await expect(rows.last()).toHaveCSS('outline-style', 'solid');
      await expect(rows.last()).toBeInViewport({ ratio: 1 });
      await expect(refresh).toBeInViewport();
      await expect(refresh).toHaveCSS('height', mobile ? '44px' : '32px');
      await capture('bottom');
      await act(rows.last());
      await expectLuckyBagDetailReady(page.getByRole('dialog', { name: '福袋详情' }));
      await page.keyboard.press('Escape');
      await expect(rows.last()).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      expect(reads).toBe(3);
    });
  }
