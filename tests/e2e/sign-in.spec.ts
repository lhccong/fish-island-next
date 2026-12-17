import { expect, test, type WebSocketRoute } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { assertArea } from './sign-in-layout';

for (const viewport of [
  { width: 1280, height: 720 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
]) {
  test.describe(`${viewport.width}px`, () => {
    test.use({
      viewport,
      isMobile: viewport.width <= 760,
      hasTouch: viewport.width <= 760,
      deviceScaleFactor: 1,
    });
    for (const skin of builtinSkins)
      for (const mode of ['light', 'dark']) {
        test(`${skin.id} ${mode}: 签到日历、补签与恢复`, async ({ page }, info) => {
          await page.clock.setFixedTime(new Date('2026-11-14T04:00:00Z'));
          await page.addInitScript(
            ({ skin, mode }) => {
              localStorage.setItem('fish-island:skin', skin);
              localStorage.setItem('fish-island:color-mode', mode);
              sessionStorage.setItem(
                'fish-island-next.session:https%3A%2F%2Fapi.yucoder.cn',
                JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
              );
            },
            { skin: skin.id, mode },
          );
          const sockets: WebSocketRoute[] = [];
          await page.routeWebSocket(/\/ws\//, (socket) => {
            sockets.push(socket);
            socket.onMessage(() => {});
          });
          await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
          await page.route('**/api/user/get/login', (route) =>
            route.fulfill({
              json: {
                code: 0,
                data: { id: 'synthetic-sign-user', userName: '签到测试岛友', userRole: 'user' },
              },
            }),
          );
          let signed = false,
            madeUp = false,
            signPosts = 0,
            makePosts = 0,
            reads = 0;
          let calendarState: 'loading' | 'error' | 'empty' | 'ready' = 'loading';
          let release!: () => void;
          const gate = new Promise<void>((resolve) => {
            release = resolve;
          });
          let statusReads = 0;
          let statusAvailable = false;
          await page.route('**/api/sign/status', (route) => {
            statusReads++;
            return route.fulfill({
              json: !statusAvailable
                ? { code: 50000, message: '签到状态暂不可用' }
                : { code: 0, data: { todaySigned: signed } },
            });
          });
          await page.route('**/api/sign/month?*', async (route) => {
            reads++;
            if (calendarState === 'loading') await gate;
            if (calendarState === 'error')
              return route.fulfill({ json: { code: 50000, message: '签到记录暂不可用' } });
            const url = new URL(route.request().url());
            const year = Number(url.searchParams.get('year')),
              month = Number(url.searchParams.get('month'));
            await route.fulfill({
              json: {
                code: 0,
                data: {
                  year,
                  month,
                  continuousDays: signed ? 4 : 3,
                  totalSignInDays: 15,
                  currentPoints: madeUp ? 100 : signed ? 110 : 100,
                  remainMakeUpCount: madeUp ? 2 : 3,
                  days:
                    calendarState === 'empty'
                      ? []
                      : Array.from({ length: new Date(year, month, 0).getDate() }, (_, i) => ({
                          day: i + 1,
                          date: `${year}-${String(month).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`,
                          rewardPoints: 10,
                          signed:
                            month === 11 && ((i + 1 === 14 && signed) || (i + 1 === 13 && madeUp)),
                          isToday: month === 11 && i + 1 === 14,
                          canMakeUp: month === 11 && i + 1 === 13 && !madeUp,
                          signType:
                            month === 11 && i + 1 === 13 && madeUp
                              ? 2
                              : month === 11 && i + 1 === 14 && signed
                                ? 1
                                : null,
                        })),
                },
              },
            });
          });
          await page.route('**/api/user/signIn', async (route) => {
            signPosts++;
            expect(route.request().method()).toBe('POST');
            if (signPosts === 1)
              return route.fulfill({ json: { code: 50000, message: '签到失败，请重试' } });
            signed = true;
            await route.fulfill({
              json: { code: 0, data: { totalPoints: 10, bonusPoints: 0, nextDayBonus: 5 } },
            });
          });
          await page.route('**/api/sign/makeup', async (route) => {
            makePosts++;
            expect(route.request().postDataJSON()).toEqual({ signDate: '2026-11-13' });
            if (makePosts === 1)
              return route.fulfill({ json: { code: 50000, message: '补签暂时失败' } });
            madeUp = true;
            await route.fulfill({
              json: { code: 0, data: { totalPoints: 10, bonusPoints: 0, nextDayBonus: 0 } },
            });
          });
          await page.goto('/');
          const entry = page.locator('[data-sign-in-entry]:visible');
          await expect(entry).toBeVisible();
          await expect.poll(() => statusReads).toBeGreaterThan(0);
          await expect(entry.locator('svg')).toBeVisible();
          const mobile = viewport.width <= 760;
          const hasLabel = !mobile && ['pixel-island', 'whale-bay'].includes(skin.id);
          await expect(entry).toHaveText(hasLabel ? '签到' : '');
          await expect(entry.locator('[data-sign-in-reminder]')).toHaveCount(0);
          statusAvailable = true;
          await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
          await expect(entry).toHaveAccessibleName('每日签到，今日未签到');
          await expect(entry.locator('[data-sign-in-reminder]')).toBeVisible();
          const entryBox = await entry.boundingBox();
          expect(entryBox!.width).toBeGreaterThanOrEqual(44);
          expect(entryBox!.height).toBeGreaterThanOrEqual(44);
          if (mobile) {
            const header = page.locator('header').filter({ has: entry });
            const rail = page.getByRole('complementary', { name: '应用导航' });
            await expect(rail.getByRole('button')).toHaveCount(0);
            await expect(rail.getByRole('link')).toHaveCount(3);
            let right = entryBox!.x + entryBox!.width;
            for (const name of ['消息通知', '切换主题', '用户菜单']) {
              const button = header.getByRole('button', { name, exact: true });
              await expect(button).toBeInViewport({ ratio: 1 });
              const box = (await button.boundingBox())!;
              expect(box.x).toBeGreaterThanOrEqual(right);
              expect(box.y).toBe(entryBox!.y);
              expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
              right = box.x + box.width;
            }
          }
          if (skin.id === 'wps' && viewport.width > 760) {
            const themeEntry = page.getByRole('button', { name: '切换主题', exact: true });
            for (const width of [761, 1024, 1280, 1920]) {
              await page.setViewportSize({ width, height: viewport.height });
              const signBox = (await entry.boundingBox())!;
              const themeBox = (await themeEntry.boundingBox())!;
              expect(themeBox.x - (signBox.x + signBox.width)).toBeGreaterThanOrEqual(8);
              expect(themeBox.width).toBe(44);
              expect(themeBox.height).toBeGreaterThanOrEqual(44);
              expect(
                Math.abs(themeBox.y + themeBox.height / 2 - (signBox.y + signBox.height / 2)),
              ).toBeLessThanOrEqual(1);
              expect(themeBox.x + themeBox.width).toBeLessThanOrEqual(width - 12);
              await entry.hover();
              await themeEntry.click();
              await expect(page.getByRole('dialog', { name: '主题模式' })).toBeVisible();
              await page.keyboard.press('Escape');
              await expect(themeEntry).toBeFocused();
              if (width === 1920)
                await page.screenshot({ path: info.outputPath(`wps-entry-${mode}.png`) });
            }
            await page.setViewportSize(viewport);
          }
          await entry.focus();
          await page.screenshot({ path: info.outputPath('sign-in-entry.png') });
          if (viewport.width <= 760) await entry.tap();
          else await page.keyboard.press('Enter');
          const dialog = page.getByRole('dialog', { name: '每日签到', exact: true });
          const scroll = dialog.getByRole('region', { name: '签到详情' });
          await expect(dialog.getByText('正在读取签到记录…')).toBeVisible();
          calendarState = 'error';
          release();
          await expect(dialog.getByRole('alert')).toContainText('签到记录暂不可用');
          calendarState = 'empty';
          await dialog.getByRole('button', { name: '重新读取' }).click();
          await expect(dialog.getByText('本月暂无签到日历，请稍后重新读取。')).toBeVisible();
          calendarState = 'ready';
          await dialog.getByRole('button', { name: '重新读取' }).click();
          await expect(dialog.getByLabel('月度签到日历')).toBeVisible();
          await assertArea(scroll, mobile);
          if (mobile) {
            const rect = await dialog.getByRole('button', { name: /11月13日/ }).boundingBox();
            expect(rect!.width).toBeGreaterThanOrEqual(44);
            expect(rect!.height).toBeGreaterThanOrEqual(44);
          }
          await page.screenshot({ path: info.outputPath(`sign-in-top-${skin.id}-${mode}.png`) });
          await dialog.getByRole('button', { name: '立即签到' }).click();
          await expect(dialog.getByRole('alert')).toContainText('签到失败，请重试');
          await expect(entry.locator('[data-sign-in-reminder]')).toHaveCount(1);
          await dialog.getByRole('button', { name: '立即签到' }).click();
          await expect(dialog.getByRole('button', { name: '今日已签到' })).toBeDisabled();
          await expect(entry.locator('[data-sign-in-reminder]')).toHaveCount(0);
          await expect(
            dialog.getByRole('status').filter({ hasText: '获得 10 积分' }),
          ).toBeVisible();
          expect(signPosts).toBe(2);
          const dateButton = dialog.getByRole('button', { name: /11月13日/ });
          await dateButton.scrollIntoViewIfNeeded();
          if (mobile) await dateButton.tap();
          else await dateButton.click();
          const confirm = page.getByRole('dialog', { name: '确认补签', exact: true });
          await expect(confirm).toContainText('20 积分');
          await confirm.getByRole('button', { name: '取消补签' }).click();
          expect(makePosts).toBe(0);
          await dateButton.click();
          await confirm.getByRole('button', { name: '确认补签', exact: true }).click();
          await expect(confirm.getByRole('alert')).toContainText('补签暂时失败');
          await confirm.getByRole('button', { name: '确认补签', exact: true }).click();
          await expect(confirm).toHaveCount(0);
          await expect(
            dialog.getByRole('status').filter({ hasText: '已消耗 20 积分' }),
          ).toBeVisible();
          await dialog.getByRole('button', { name: '上个月' }).click();
          await expect(dialog.getByRole('heading', { name: '2026年 10月' })).toBeVisible();
          await expect(dialog.getByLabel('月度签到日历')).toBeVisible();
          if (skin.id === 'wechat' && mode === 'light') {
            const beforeSwitch = reads;
            const beforeStatusSwitch = statusReads;
            for (const theme of builtinSkins)
              for (const colorMode of ['light', 'dark'] as const) {
                await page.evaluate(
                  async ({ id, colorMode }) => {
                    const modulePath = '/src/features/appearance/index.ts';
                    const feature = (await import(
                      modulePath
                    )) as typeof import('../../src/features/appearance');
                    feature.useAppearanceStore.getState().setSkinId(id);
                    feature.useAppearanceStore.getState().setColorMode(colorMode);
                  },
                  { id: theme.id, colorMode },
                );
                await expect(page.locator('html')).toHaveAttribute('data-skin', theme.id);
                await expect(page.locator('html')).toHaveAttribute('data-color-mode', colorMode);
                await expect(dialog.getByRole('heading', { name: '2026年 10月' })).toBeVisible();
                await expect(dialog.getByRole('button', { name: '今日已签到' })).toBeDisabled();
                expect(reads).toBe(beforeSwitch);
                expect(statusReads).toBe(beforeStatusSwitch);
              }
            await page.evaluate(async () => {
              const modulePath = '/src/features/appearance/index.ts';
              const feature = (await import(
                modulePath
              )) as typeof import('../../src/features/appearance');
              feature.useAppearanceStore.getState().setSkinId('wechat');
              feature.useAppearanceStore.getState().setColorMode('light');
            });
          }
          await dialog.getByRole('button', { name: '回到本月' }).click();
          await expect(dialog.getByRole('heading', { name: '2026年 11月' })).toBeVisible();
          await expect(dialog.getByLabel('月度签到日历')).toBeVisible();
          await scroll.evaluate((element) => {
            element.scrollTop = element.scrollHeight;
          });
          await assertArea(scroll, mobile);
          const layout = await dialog.evaluate((element) => ({
            overflow: element.scrollWidth > element.clientWidth,
            right: element.getBoundingClientRect().right,
            width: window.innerWidth,
          }));
          expect(layout.overflow).toBe(false);
          expect(layout.right).toBeLessThanOrEqual(layout.width);
          await page.screenshot({ path: info.outputPath(`sign-in-${skin.id}-${mode}.png`) });
          const before = reads;
          await page.keyboard.press('Escape');
          await expect(dialog).toHaveCount(0);
          await expect(entry).toBeFocused();
          await expect(entry).toHaveAccessibleName('每日签到，今日已签到');
          expect(reads).toBe(before);
          await expect(page.locator('body')).toHaveJSProperty('scrollWidth', viewport.width);
          await page.getByRole('button', { name: '用户菜单', exact: true }).click();
          await page.getByRole('menuitem', { name: '个人资料与签到', exact: true }).click();
          const profileEntry = page.getByRole('button', { name: '每日签到', exact: true });
          await expect(profileEntry.locator('[data-sign-in-reminder]')).toHaveCount(0);
          await profileEntry.click();
          await expect(dialog.getByRole('button', { name: '今日已签到' })).toBeDisabled();
          sockets.forEach((socket) => socket.close());
        });
      }
  });
}
