import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';
import { setupChatMenu, expectNoPageOverflow } from './chat-menu-fixture';
import { routeGiftActionTickets } from './gift-action-ticket-fixture';

test.setTimeout(60000);

async function slide(page: Page, slider: Locator, mobile: boolean) {
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  const end = box.x + box.width / 2;
  if (!mobile) {
    await page.mouse.move(box.x + 8, y);
    await page.mouse.down();
    await page.mouse.move(end, y, { steps: 8 });
    await page.mouse.up();
  } else await dragTouch(page, box.x + 8, y, end - box.x - 8, 0);
}

async function dragTouch(page: Page, x: number, y: number, dx: number, dy: number) {
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }],
    });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} admin requests verification without banning`, async ({
      page,
      isMobile,
    }, info) => {
      const state = await setupAdmin(page, skin.id, mode);
      const press = (target: Locator) => (isMobile ? target.tap() : target.click());
      const target = page.getByRole('button', { name: '要求验证', exact: true });
      const requests: string[] = [];
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/gift/verification/require?*', async (route) => {
        expect(route.request().method()).toBe('POST');
        requests.push(new URL(route.request().url()).search);
        await gate;
        return route.fulfill({
          json:
            requests.length === 1 ? { code: 50001, message: '提交失败' } : { code: 0, data: true },
        });
      });
      state.phase = 'empty';
      state.delay = 600;
      await page.goto('/admin/user', { waitUntil: 'domcontentloaded' });
      const table = page.getByRole('table', { name: '管理记录' });
      await expect(table.getByText('正在加载管理列表…')).toBeVisible();
      await expect(table.getByText('暂无记录，可调整筛选条件或新建记录')).toBeVisible();
      await expect(target).toHaveCount(0);
      state.phase = 'error';
      state.delay = 0;
      await press(page.getByRole('button', { name: '刷新', exact: true }));
      await expect(table.getByRole('alert')).toBeVisible();
      state.phase = 'success';
      await press(table.getByRole('button', { name: '重试' }));
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(target).toBeVisible();
      if (!isMobile) await target.hover();
      expect((await target.boundingBox())!.height).toBe(isMobile ? 44 : 32);
      await press(target);
      const dialog = page.getByRole('dialog', { name: '要求验证' });
      await expect(dialog).toContainText('合成用户');
      await expect(dialog).toContainText('滑块验证');
      await page.keyboard.press('Escape');
      await expect(target).toBeFocused();
      await press(target);
      if (skin.id === 'wechat') await dialog.screenshot({ path: info.outputPath('admin.png') });
      const confirm = dialog.locator('[type=submit]');
      await press(confirm);
      await expect(confirm).toBeDisabled();
      await expect(confirm.getByRole('status')).toBeVisible();
      release();
      await expect(dialog.getByRole('alert')).toContainText('提交失败');
      await press(confirm);
      await expect(page.getByText('已要求验证', { exact: true })).toBeVisible();
      await expect(target).toBeFocused();
      expect(requests).toEqual(['?userId=1', '?userId=1']);
      expect(state.requests.some((r) => r.path.includes('script/mark'))).toBe(false);
      await expectNoPageOverflow(page);
    });

    test(`${skin.id} ${mode} gift puzzle retry, cancel and resume`, async ({
      page,
      isMobile,
    }, info) => {
      const fixture = await setupChatMenu(page, skin.id, mode);
      const press = (target: Locator) => (isMobile ? target.tap() : target.click());
      const pictures = await page.evaluate(() => {
        const image = (piece: boolean) => {
          const canvas = document.createElement('canvas');
          canvas.width = piece ? 50 : 310;
          canvas.height = 155;
          const ctx = canvas.getContext('2d')!;
          if (!piece) {
            ctx.fillStyle = '#7aa6bb';
            ctx.fillRect(0, 0, 310, 155);
          }
          ctx.fillStyle = piece ? '#e7f2ea' : '#415365';
          ctx.fillRect(piece ? 0 : 130, 50, 50, 50);
          return canvas.toDataURL().split(',')[1];
        };
        return { background: image(false), piece: image(true) };
      });
      let pending = true,
        attempts = 0,
        puzzles = 0,
        writes = 0;
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/gift/verification/puzzle', async (route) => {
        const id = String(++puzzles);
        await gate;
        return route.fulfill({
          json: { code: 0, data: puzzles === 1 ? null : { id, ...pictures } },
        });
      });
      await page.route('**/api/gift/verification/check', (route) => {
        const answer = route.request().postDataJSON();
        expect(answer.id).toBe(String(puzzles));
        attempts++;
        if (Math.abs(answer.x - 130) > 5)
          return route.fulfill({ json: { code: 50001, message: '拼图未对齐' } });
        pending = false;
        return route.fulfill({ json: { code: 0, data: true } });
      });
      const required = { code: 40301, message: '请先完成滑块验证' };
      const ticket = await routeGiftActionTickets(page, 'redpacket/grab');
      await page.route('**/api/redpacket/detail?*', (route) =>
        route.fulfill({
          json: { code: 0, data: { type: 3, status: 0, remainingCount: 2, name: '合成题目' } },
        }),
      );
      await page.route('**/api/redpacket/grab?*', (route) => {
        ticket(route.request());
        expect(new URL(route.request().url()).searchParams.get('answer')).toBe('鱼');
        writes++;
        return route.fulfill({ json: pending ? required : { code: 0, data: 7 } });
      });
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('保留草稿');
      fixture.push('601', '[redpacket]rpc_quiz[/redpacket]');
      const card = page.locator('[data-message-id="601"]');
      await card.getByLabel('红包答案').fill('鱼');
      const grab = card.getByRole('button', { name: '提交答案' });
      await press(grab);
      const dialog = page.getByRole('dialog', { name: '滑块验证' });
      const slider = dialog.getByRole('slider');
      const confirm = dialog.getByRole('button', { name: '验证并继续' });
      const retry = dialog.getByRole('button', { name: '重试' });
      await expect(dialog.getByText('正在加载拼图…')).toBeVisible();
      release();
      await expect(dialog.getByRole('alert')).toContainText('未获取到拼图');
      await press(retry);
      await expect(slider).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(grab).toBeFocused();
      expect(writes).toBe(1);
      expect(attempts).toBe(0);
      await press(grab);
      await expect(slider).toBeVisible();
      await expect(confirm).toBeDisabled();
      await slider.press('ArrowRight');
      await press(confirm);
      await expect(dialog.getByRole('alert')).toContainText('拼图未对齐');
      expect(writes).toBe(2);
      await press(retry);
      await expect(slider).toBeVisible();
      const region = dialog.getByRole('region');
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(region).toHaveCSS('padding-right', isMobile ? '20px' : '24px');
      await expectNoPageOverflow(page);
      if (skin.id === 'wechat') await dialog.screenshot({ path: info.outputPath('slider.png') });
      const viewport = page.viewportSize()!;
      await page.setViewportSize({ ...viewport, height: 308 });
      await expect
        .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeGreaterThan(0);
      await region.focus();
      if (isMobile) {
        const box = (await region.boundingBox())!;
        await dragTouch(
          page,
          box.x + box.width / 2,
          box.y + box.height * 0.85,
          0,
          -box.height * 0.72,
        );
      } else await region.press('End');
      await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      const rail = region.locator('..').locator('[data-orientation="vertical"]');
      if (isMobile) await expect(rail).toBeHidden();
      else await expect(rail).toHaveCSS('opacity', '1');
      await expect(confirm).toBeInViewport();
      await slider.focus();
      await expect(slider).toBeInViewport();
      // 等待触屏惯性或 End 的原生滚动结束后再反向滚动。
      await region.evaluate(
        (el) =>
          new Promise<void>((resolve) => {
            let previous = el.scrollTop;
            let stable = 0;
            function frame() {
              stable = previous === el.scrollTop ? stable + 1 : 0;
              previous = el.scrollTop;
              if (stable >= 4) resolve();
              else requestAnimationFrame(frame);
            }
            requestAnimationFrame(frame);
          }),
      );
      await region.press('Home');
      await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(0);
      await page.setViewportSize(viewport);
      await slide(page, slider, isMobile);
      const value = await slider.inputValue();
      const count = puzzles;
      for (const [id, color] of [
        [skin.id === 'wps' ? 'wechat' : 'wps', mode === 'light' ? 'dark' : 'light'],
        [skin.id, mode],
      ]) {
        await page.evaluate(
          async ({ id, color }) => {
            const { useAppearanceStore } = await import('/src/features/appearance/index.ts');
            useAppearanceStore.getState().setSkinId(id);
            useAppearanceStore.getState().setColorMode(color);
          },
          { id, color },
        );
        await expect(page.locator('html')).toHaveAttribute('data-skin', id);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', color);
        await expect(slider).toHaveValue(value);
        expect(puzzles).toBe(count);
      }
      await press(confirm);
      await expect(card).toContainText('抢到 7 积分');
      expect(writes).toBe(3);
      expect(attempts).toBe(2);

      pending = true;
      const bag = {
        id: 'lb_demo',
        name: '合成福袋',
        creatorName: '合成岛友',
        totalAmount: 20,
        winnerCount: 1,
        participantCount: 0,
        type: 1,
        status: 0,
        joined: false,
        drawTime: Date.now() + 180000,
      };
      const bagTicket = await routeGiftActionTickets(page, 'luckybag/join');
      await page.route('**/api/luckybag/detail?*', (route) =>
        route.fulfill({ json: { code: 0, data: bag } }),
      );
      await page.route('**/api/luckybag/join?*', (route) => {
        bagTicket(route.request());
        writes++;
        if (!pending) bag.joined = true;
        return route.fulfill({ json: pending ? required : { code: 0, data: true } });
      });
      fixture.push('602', '[luckybag]lb_demo[/luckybag]');
      const bagCard = page.locator('[data-message-id="602"]');
      const direct = bagCard.getByRole('button', { name: '直接参与' });
      await press(direct);
      await press(dialog.getByRole('button', { name: '关闭滑块验证' }));
      await expect(direct).toBeFocused();
      await press(bagCard.getByRole('button', { name: '查看福袋：合成福袋' }));
      const detail = page.getByRole('dialog', { name: '福袋详情' });
      const join = detail.getByRole('button', { name: '参与福袋' });
      await press(join);
      await expect(slider).toBeVisible();
      await slide(page, slider, isMobile);
      await press(confirm);
      await expect(detail.getByRole('button', { name: '已参与' })).toBeDisabled();
      expect(writes).toBe(6);
      expect(attempts).toBe(3);
      await page.keyboard.press('Escape');
      await expect(draft).toHaveText('保留草稿');
      expect(fixture.stats().connections).toBe(1);
      await expectNoPageOverflow(page);
    });
  }
