import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setup, noOverflow } from './fish-circle-fixture';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} 按最低等级筛选并按号开奖`, async ({ page, isMobile }, info) => {
      test.setTimeout(60000);
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { id: skin.id, mode },
      );
      const state = await setup(page);
      const checks: string[] = [];
      page.on('request', (request) => {
        if (request.url().endsWith('/vip/check/permanent')) checks.push(request.url());
      });
      const activate = (target: Locator) => (isMobile ? target.tap() : target.click());
      const more = page.getByRole('button', { name: '更多动态操作' });
      const open = async () => {
        await activate(more);
        await activate(page.getByRole('menuitem', { name: '发起抽奖' }));
      };
      await open();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const dialog = page.getByRole('dialog');
      const region = dialog.getByRole('region');
      const button = (name: string) => dialog.getByRole('button', { name });
      const layout = async () => {
        await noOverflow(page);
        const box = await region.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          const child = el.querySelector('div > div')!.getBoundingClientRect();
          return { gap: rect.right - child.right, overflow: el.scrollWidth - el.clientWidth };
        });
        expect(box.gap).toBeGreaterThanOrEqual(isMobile ? 20 : 24);
        expect(box.overflow).toBeLessThanOrEqual(1);
        await expect(button('关闭抽奖')).toBeInViewport();
      };
      await activate(button('关闭抽奖'));
      await expect(more).toBeFocused();
      await open();
      await expect(button('无额外条件')).toHaveAttribute('aria-pressed', 'true');
      const prepare = button('生成编号');
      await expect(prepare).toHaveCSS('min-height', isMobile ? '44px' : '32px');
      if (!isMobile) await prepare.hover();
      await button('无额外条件').focus();
      await page.keyboard.press('Tab');
      await expect(button('关注动态作者')).toBeFocused();
      await activate(button('关注动态作者'));
      await activate(button('核心岛民'));
      expect(checks).toHaveLength(0);
      const amount = dialog.getByRole('textbox', { name: '最低累计赞助金额（元）' });
      await expect(amount).toHaveValue('9.9');
      await activate(amount);
      await expect(amount).toBeFocused();
      if (isMobile) await expect(amount).toHaveCSS('min-height', '44px');
      for (const value of ['', '0', '9.999']) {
        await amount.fill(value);
        await expect(prepare).toBeDisabled();
        await expect(dialog.getByRole('alert')).toContainText('赞助金额');
      }
      await layout();
      await amount.fill('12.50');
      const level = dialog.getByRole('combobox', { name: '最低参与等级' });
      await activate(level);
      const list = page.getByRole('listbox');
      await expect(list).toBeInViewport({ ratio: 0.99 });
      await page.keyboard.press('End');
      await expect(page.getByRole('option', { name: '14 级及以上', exact: true })).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(level).toBeFocused();
      await activate(level);
      await activate(page.getByRole('option', { name: '5 级及以上', exact: true }));
      await expect(level).toContainText('5 级及以上');
      await expect(button('无额外条件')).toHaveAttribute('aria-pressed', 'false');
      await layout();
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('conditions.png') });
      await page.route(
        '**/moments/lottery/prepare',
        (route) => route.fulfill({ json: { code: 0, data: { count: 0 } } }),
        { times: 1 },
      );
      const prepared = page.waitForRequest('**/moments/lottery/prepare');
      await activate(prepare);
      expect((await prepared).postDataJSON()).toEqual({
        momentId: '1001',
        following: true,
        sponsor: true,
        minSponsorAmount: '12.50',
        minLevel: 5,
      });
      await expect(dialog.getByRole('status')).toContainText('暂无符合条件');
      await layout();
      await activate(button('无额外条件'));
      await expect(amount).toHaveCount(0);
      await expect(button('核心岛民')).toHaveAttribute('aria-pressed', 'false');
      await expect(button('关注动态作者')).toHaveAttribute('aria-pressed', 'false');
      await expect(level).toContainText('不限等级');
      state.mutationFailure = true;
      const unrestricted = page.waitForRequest('**/moments/lottery/prepare');
      await activate(prepare);
      expect((await unrestricted).postDataJSON()).toEqual({
        momentId: '1001',
        following: false,
        sponsor: false,
        minLevel: null,
      });
      await expect(dialog.getByRole('alert')).toContainText('合成操作失败');
      await layout();
      state.mutationFailure = false;
      await activate(button('关注动态作者'));
      await activate(button('核心岛民'));
      await amount.fill('12.50');
      const finishPreparing = state.pauseLottery();
      await activate(prepare);
      await expect(dialog.getByRole('status')).toContainText('正在编号');
      await expect(amount).toBeDisabled();
      await layout();
      finishPreparing();
      const input = dialog.getByRole('textbox', { name: '中奖号码' });
      await expect(input).toBeVisible();
      await activate(button('调整条件'));
      await expect(amount).toHaveValue('12.50');
      await activate(level);
      await activate(page.getByRole('option', { name: '5 级及以上', exact: true }));
      await activate(prepare);
      await activate(input);
      await input.fill('1 01');
      await expect(dialog.getByRole('alert')).toContainText('不能重复');
      await expect(button('开奖')).toBeDisabled();
      await input.fill('121');
      await expect(dialog.getByRole('alert')).toContainText('1 到 120');
      await input.fill('7，2 1');
      await layout();
      state.mutationFailure = true;
      await activate(button('开奖（3 人）'));
      await expect(dialog.getByRole('alert')).toContainText('合成操作失败');
      await expect(input).toHaveValue('7，2 1');
      state.mutationFailure = false;
      const numbers = [7, 2, 1, ...Array.from({ length: 25 }, (_, i) => i + 10)];
      await input.fill(numbers.join('，'));
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('numbers.png') });
      const finishDrawing = state.pauseLottery();
      const draw = page.waitForRequest('**/moments/lottery/start');
      await activate(button('开奖（28 人）'));
      expect((await draw).postDataJSON()).toEqual({
        momentId: '1001',
        poolId: 'synthetic-pool',
        numbers,
      });
      await expect(dialog.getByRole('status')).toContainText('正在开奖');
      await expect(input).toBeDisabled();
      finishDrawing();
      const roll = dialog.getByRole('status', { name: '正在滚动参与名单' });
      await expect(roll).toBeVisible();
      const ticket = await roll.evaluate(async (el) => {
        const row = [...el.querySelectorAll('b')].find(
          (item) => item.textContent === '合成岛友7',
        )!.parentElement!;
        const top = row.getBoundingClientRect().top;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        return [
          row.querySelector('strong')?.textContent,
          row.querySelector('img')?.src,
          row.getBoundingClientRect().top < top,
        ];
      });
      expect(ticket).toEqual(['7 号', 'https://circle.test/avatar.svg', true]);
      await layout();
      if (skin.id === 'moyu-island') {
        await dialog.screenshot({ path: info.outputPath('rolling.png') });
        await expect(roll).toBeHidden({ timeout: 8500 });
      } else {
        await activate(button('跳过动画'));
      }
      const rows = dialog.getByRole('listitem');
      const winners = dialog.getByRole('list', { name: '中奖岛友' }).getByRole('listitem');
      const others = dialog.getByRole('list', { name: '其他参与者' }).getByRole('listitem');
      await expect(winners).toHaveCount(28);
      await expect(others).toHaveCount(92);
      await expect(rows.first().locator('img')).toHaveJSProperty('complete', true);
      await expect(others.first()).toContainText('合成岛友3');
      await expect(winners.nth(1).locator('img')).toHaveCount(0);
      const actual = await rows.evaluateAll((items) =>
        items.map((row) => [
          row.querySelector('b')?.textContent,
          row.querySelector('strong')?.textContent,
        ]),
      );
      const order = [
        ...numbers,
        ...Array.from({ length: 120 }, (_, i) => i + 1).filter((n) => !numbers.includes(n)),
      ];
      expect(actual).toEqual(order.map((n) => [`合成岛友${n}`, `${n} 号`]));
      await expect(rows.first()).toBeInViewport();
      await region.focus();
      if (!isMobile) await region.hover();
      const rail = dialog.locator('[data-orientation="vertical"]');
      if (isMobile) await expect(rail).toHaveCSS('visibility', 'hidden');
      else await expect(rail).toHaveCSS('opacity', '1');
      await layout();
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('winners.png'), animations: 'disabled' });
      if (isMobile) {
        const client = await page.context().newCDPSession(page);
        const box = (await region.boundingBox())!;
        const x = box.x + box.width / 2;
        const y = box.y + box.height * 0.8;
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (let i = 1; i <= 6; i++)
          await client.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - 30 * i }],
          });
        await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await client.detach();
      } else await page.mouse.wheel(0, 250);
      await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await layout();
      await region.focus();
      await page.keyboard.press('End');
      await expect(rows.last()).toBeInViewport({ ratio: 0.99 });
      await layout();
      await page.keyboard.press('Tab');
      await expect(button('完成')).toBeFocused();
      await activate(button('完成'));
      await expect(dialog).toHaveCount(0);
      await expect(more).toBeFocused();
      const comment = page.getByText(
        '抽奖条件：点赞本条动态（作者除外），关注动态作者、核心岛民（累计赞助摸鱼岛满 12.5 元）、5 级及以上',
      );
      await expect(comment).toBeVisible();
      await expect(comment).toContainText('第1名 7号');
      await expect(comment).toHaveCSS('white-space', 'pre-wrap');
      expect(await comment.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
        1,
      );
      if (skin.id === 'moyu-island')
        await comment.screenshot({ path: info.outputPath('comment.png') });
      await noOverflow(page);
      expect(state.actions.filter((v) => v === 'lottery/start')).toHaveLength(1);
    });
  }
}

test('换肤保留编号、输入和评论草稿，减少动态效果时直接显示结果', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const state = await setup(page);
  await page.getByRole('button', { name: '评论 0', exact: true }).click();
  const draft = page.getByRole('textbox', { name: '评论内容' });
  await draft.fill('合成草稿');
  await page.getByRole('button', { name: '更多动态操作' }).click();
  await page.getByRole('menuitem', { name: '发起抽奖' }).click();
  const dialog = page.getByRole('dialog');
  await dialog.getByRole('button', { name: '生成编号' }).click();
  const input = dialog.getByRole('textbox', { name: '中奖号码' });
  await input.fill('3 2');
  for (const { id } of builtinSkins) {
    for (const mode of ['dark', 'light']) {
      await page.evaluate(
        async ({ id, mode }) => {
          const path = '/src/features/appearance/index.ts';
          const { useAppearanceStore } = await import(path);
          useAppearanceStore.getState().setSkinId(id);
          useAppearanceStore.getState().setColorMode(mode);
        },
        { id, mode },
      );
      await expect(page.locator('html')).toHaveAttribute('data-skin', id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(input).toHaveValue('3 2');
    }
  }
  expect(state.actions.filter((v) => v === 'lottery/prepare')).toHaveLength(1);
  await dialog.getByRole('button', { name: '开奖（2 人）' }).click();
  await expect(dialog.getByRole('listitem').first()).toHaveCSS('animation-name', 'none');
  await page.keyboard.press('Escape');
  await expect(page.getByText('抽奖条件：点赞本条动态（作者除外），无额外条件')).toBeVisible();
  await expect(draft).toHaveValue('合成草稿');
  await expect(page.getByRole('button', { name: '评论 1', exact: true })).toBeVisible();
});
