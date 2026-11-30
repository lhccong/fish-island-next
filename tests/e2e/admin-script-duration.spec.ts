import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';

async function scrollForm(page: Page, region: Locator, mobile: boolean) {
  if (!mobile) {
    await region.hover();
    await page.mouse.wheel(0, 150);
    return;
  }
  const area = (await region.boundingBox())!;
  const touch = await page.context().newCDPSession(page);
  const x = area.x + area.width / 2;
  const start = area.y + area.height * 0.8;
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x, y: start }],
  });
  for (let step = 1; step <= 5; step++) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x, y: start - area.height * 0.12 * step }],
    });
  }
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: sets script ban duration and retries a failed submission`, async ({
      page,
      isMobile,
    }, info) => {
      const state = await setupAdmin(page, skin.id, mode);
      const press = (target: Locator) => (isMobile ? target.tap() : target.click());
      const requests = () => state.requests.filter(({ path }) => path === 'redpacket/script/mark');
      const table = page.getByRole('table', { name: '管理记录' });
      const refresh = page.getByRole('button', { name: '刷新', exact: true });
      const trigger = page.getByRole('button', { name: '封禁脚本', exact: true });

      state.phase = 'empty';
      state.delay = 700;
      await page.goto('/admin/user', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(table.getByText('正在加载管理列表…')).toBeVisible();
      await expect(table.getByText('暂无记录，可调整筛选条件或新建记录')).toBeVisible();
      await expect(trigger).toHaveCount(0);
      state.delay = 0;
      state.phase = 'error';
      await press(refresh);
      await expect(table.getByRole('alert')).toBeVisible();
      state.phase = 'success';
      await press(table.getByRole('button', { name: '重试', exact: true }));
      await press(trigger);

      const dialog = page.getByRole('dialog', { name: '封禁脚本' });
      const duration = dialog.getByRole('textbox', { name: '封禁时长' });
      const unit = dialog.getByRole('combobox', { name: '单位' });
      const confirm = dialog.getByRole('button', { name: '确认', exact: true });
      const region = dialog.getByRole('region', { name: '封禁脚本表单' });
      await expect(duration).toHaveValue('24');
      await expect(unit).toHaveText('小时');
      const viewport = page.viewportSize()!;
      const bounds = (await dialog.boundingBox())!;
      expect(bounds.x).toBeGreaterThanOrEqual(0);
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(viewport.width);
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await region.evaluate((el) => getComputedStyle(el).paddingInlineEnd)).toBe(
        isMobile ? '20px' : '24px',
      );
      expect((await confirm.boundingBox())!.height).toBe(isMobile ? 44 : 32);
      expect((await duration.boundingBox())!.height).toBeGreaterThanOrEqual(44);

      await press(duration);
      await duration.fill('0');
      await expect(dialog.getByRole('alert')).toHaveText('请输入正整数封禁时长。');
      await expect(confirm).toBeDisabled();
      expect(requests()).toHaveLength(0);
      await duration.fill('3');
      await expect(confirm).toBeEnabled();
      await expect(dialog.getByRole('alert')).toHaveCount(0);

      await unit.press('Enter');
      await expect(page.getByRole('option', { name: '小时' })).toHaveAttribute(
        'data-state',
        'checked',
      );
      await page.keyboard.press('Escape');
      await expect(unit).toBeFocused();
      await press(unit);
      const days = page.getByRole('option', { name: '天', exact: true });
      const options = (await page.getByRole('listbox').boundingBox())!;
      expect(options.x).toBeGreaterThanOrEqual(0);
      expect(options.x + options.width).toBeLessThanOrEqual(viewport.width);
      await press(days);
      await expect(unit).toHaveText('天');
      if (skin.id === 'moyu-island' || skin.id === 'wps')
        await dialog.screenshot({ path: info.outputPath('duration.png') });

      state.mutationFail = true;
      let finishRequest!: () => void;
      state.scriptMarkGate = new Promise<void>((resolve) => {
        finishRequest = resolve;
      });
      try {
        await press(confirm);
        await expect(dialog.getByRole('status')).toHaveText('正在提交…');
        await expect(dialog.locator('button[type="submit"]')).toBeDisabled();
        await expect(duration).toBeDisabled();
        await expect(unit).toBeDisabled();
      } finally {
        finishRequest();
      }
      await expect(dialog.getByRole('alert')).toContainText('合成操作失败');
      await expect(duration).toHaveValue('3');
      await expect(unit).toHaveText('天');

      const failedBounds = (await dialog.boundingBox())!;
      await page.setViewportSize({
        width: viewport.width,
        height: Math.floor(failedBounds.height - 18),
      });
      await expect
        .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeGreaterThan(0);
      const scrollbar = region.locator('..').locator('[data-orientation="vertical"]');
      await scrollForm(page, region, isMobile);
      await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      if (isMobile) await expect(scrollbar).toBeHidden();
      else await expect(scrollbar).toHaveCSS('opacity', '1');
      expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await expect(confirm).toBeInViewport({ ratio: 1 });
      await page.setViewportSize(viewport);

      state.mutationFail = false;
      await press(confirm);
      await expect(dialog).toHaveCount(0);
      await expect(trigger).toBeFocused();
      await expect(page.getByText('已封禁脚本', { exact: true })).toBeVisible();
      expect(requests().map(({ query }) => query)).toEqual(
        Array.from({ length: 2 }, () => ({ userId: '1', mark: 'true', durationMinutes: '4320' })),
      );

      await press(trigger);
      await expect(duration).toHaveValue('24');
      await expect(unit).toHaveText('小时');
      await press(dialog.getByRole('button', { name: '关闭封禁脚本', exact: true }));
      await expect(trigger).toBeFocused();

      await press(page.getByRole('button', { name: '解禁脚本', exact: true }));
      const release = page.getByRole('dialog', { name: '解禁脚本' });
      await expect(release.getByRole('textbox')).toHaveCount(0);
      await press(release.getByRole('button', { name: '确认', exact: true }));
      await expect(page.getByText('已解禁脚本', { exact: true })).toBeVisible();
      expect(requests().at(-1)?.query).toEqual({ userId: '1', mark: 'false' });
      expect(requests()).toHaveLength(3);
    });
  }
