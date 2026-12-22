import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { report } from './annual-moment';
import { checkLayout } from './annual-poster';

export async function checkReportAccess(page: Page, mobile: boolean, mode: string, info: TestInfo) {
  let id: number | string = mode === 'light' ? 11 : '2';
  await page.route('**/api/user/get/login', (route) =>
    route.fulfill({
      json: { code: 0, data: { id, userName: '合成岛民', userRole: id === 11 ? 'admin' : 'user' } },
    }),
  );
  await page.goto('/');
  const account = page.getByRole('button', { name: '用户菜单', exact: true });
  if (mobile) await account.tap();
  else await account.click();
  const menu = page.getByRole('menu', { name: '用户菜单' });
  await expect(menu.getByRole('menuitem', { name: '我的卡片' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: '我的黑名单' })).toBeVisible();
  await expect(menu.getByRole('menuitem', { name: '年终总结', exact: true })).toBeEnabled();
  expect(await menu.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
  if (process.env.ANNUAL_CAPTURE)
    await menu.screenshot({ path: info.outputPath('account-menu.png') });
  await page.keyboard.press('Escape');
  await expect(account).toBeFocused();

  id = mode === 'light' ? '2' : 11;
  await page.evaluate(async () => {
    const path = '/src/app/config/auth.ts';
    const { authController } = await import(path);
    await authController.restore(true);
  });
}

export async function mockGeneration(page: Page) {
  const failed = Promise.withResolvers<void>();
  const saved = Promise.withResolvers<void>();
  const calls = { reads: 0, posts: 0 };
  let complete = false;
  await page.route('**/api/user/annual-report*', async (route) => {
    const req = route.request();
    expect(req.headers()['synthetic-session']).toBe('synthetic');
    if (req.method() === 'POST') {
      expect(new URL(req.url()).search).toBe('?year=2026');
      if (++calls.posts === 1) {
        await failed.promise;
        return route.fulfill({ json: { code: 50000 } });
      }
      await saved.promise;
      complete = true;
    } else if (++calls.reads === 1) return route.fulfill({ status: 503 });
    return route.fulfill({
      json: { code: 0, data: { year: 2026, report: complete ? report : null } },
    });
  });
  return { calls, fail: failed.resolve, save: saved.resolve };
}

export async function checkGenerating(page: Page, dialog: Locator, mobile: boolean) {
  const later = dialog.getByRole('button', { name: '稍后再看' });
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(region.getByRole('status')).toContainText('正在生成你的年终总结');
  await expect(region).toContainText('关闭弹窗后会继续生成');
  await expect(region).toContainText('稍后点头像，选择「年终总结」');
  await expect(region.locator('svg image')).toBeVisible();
  await checkLayout(dialog, mobile);
  await expect(later).toBeInViewport({ ratio: 1 });
  const bounds = (await later.boundingBox())!;
  expect(bounds.height).toBe(mobile ? 44 : 32);
  expect(Math.abs(bounds.x + bounds.width / 2 - page.viewportSize()!.width / 2)).toBeLessThan(2);
  const sailing = () =>
    region.evaluate((el) =>
      el
        .getAnimations({ subtree: true })
        .some(
          (animation) =>
            animation instanceof CSSAnimation && animation.animationName.includes('sail'),
        ),
    );
  await expect.poll(sailing).toBe(true);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect.poll(sailing).toBe(false);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  if (mobile) await later.tap();
  else {
    await later.hover();
    await page.keyboard.press('Tab');
    await expect(later).toBeFocused();
    await page.keyboard.press('Enter');
  }
  await expect(dialog).toHaveCount(0);
}
