import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';

const accountId = '9223372036854775807';
const belowThresholdId = '99';
const timestamp = Date.parse('2026-12-12T03:01:00Z');
const account = (id: string, name: string, count = 100) => ({
  id,
  name,
  avatar: null,
  count: String(count),
  lastAt: String(timestamp),
  signals: [
    {
      method: 'GET',
      route: '/api/farm/friend/list',
      reason: 'HIGH_FREQUENCY',
      count: String(count - 2),
      firstAt: String(timestamp - 60_000),
      lastAt: String(timestamp),
      recentAt: [
        timestamp,
        timestamp - 12,
        timestamp - 2000,
        timestamp - 8000,
        timestamp - 12000,
      ].map(String),
    },
    {
      method: 'POST',
      route: '/api/steal',
      reason: 'FARM_RESTRICTED',
      count: '2',
      firstAt: String(timestamp),
      lastAt: String(timestamp),
    },
  ],
});
const single = {
  ...account(belowThresholdId, '首次异常', 1),
  signals: [{ ...account(accountId, '').signals[1], count: '1' }],
};
const firstPage = [
  account(accountId, '合成账号'),
  single,
  ...Array.from({ length: 10 }, (_, i) => account(String(i + 1), `岛友 ${i + 1}`)),
];

async function scrollToEnd(page: Page, scroll: Locator, mobile: boolean) {
  if (!mobile) {
    await scroll.hover();
    await page.mouse.wheel(0, 2500);
    return;
  }
  const session = await page.context().newCDPSession(page);
  const box = (await scroll.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height - 45;
  try {
    for (let swipe = 0; swipe < 7; swipe++) {
      if (await page.getByRole('button', { name: '重试异常记录' }).count()) break;
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      for (let step = 1; step <= 5; step++) {
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y - ((box.height - 95) * step) / 5 }],
        });
        await page.waitForTimeout(20);
      }
      // Lift after a short hold so the first tap on retry isn't consumed by kinetic scrolling.
      await page.waitForTimeout(160);
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  } finally {
    await session.detach();
  }
}

for (const { id: skin } of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin} ${mode}: API access observations and review`, async ({
      page,
      hasTouch,
    }, info) => {
      await page.route(
        (url) => url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
        (route) => route.abort(),
      );
      await setupAdmin(page, skin, mode);
      const press = (target: Locator) => (hasTouch ? target.tap() : target.click());
      let finishInitial!: () => void;
      const pendingInitial = new Promise<void>((resolve) => {
        finishInitial = resolve;
      });
      let today: string | null = null;
      let initialFailurePending = true;
      let retryPage = true;
      let nextRequests = 0;
      await page.route('**/api/admin/api-access?*', async (route) => {
        const query = new URL(route.request().url()).searchParams;
        expect(route.request().method()).toBe('GET');
        const day = query.get('day');
        if (initialFailurePending) {
          today = day;
          await pendingInitial;
          return route.fulfill({ status: 503, json: {} });
        }
        if (query.has('before')) {
          expect(query.get('before')).toBe('12');
          nextRequests++;
          if (retryPage) {
            retryPage = false;
            return route.fulfill({ status: 503, json: {} });
          }
          return route.fulfill({
            json: {
              code: 0,
              data: {
                records: [firstPage[0], account('200', '下一页账号', 101)],
                nextCursor: null,
              },
            },
          });
        }
        const userId = query.get('userId');
        if (userId) {
          const found = firstPage.find((item) => item.id === userId);
          return route.fulfill({
            json: {
              code: 0,
              data: { records: found ? [found] : [], nextCursor: null },
            },
          });
        }
        const records = day === today ? firstPage : [];
        return route.fulfill({
          json: { code: 0, data: { records, nextCursor: records.length ? '12' : null } },
        });
      });

      await page.goto('/admin', { waitUntil: 'domcontentloaded' });
      await press(page.getByRole('link', { name: '接口异常监控', exact: true }));
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const panel = page.getByRole('region', { name: '接口异常记录' });
      await expect(panel.getByRole('status')).toHaveText('正在加载接口异常记录…');
      await expect(panel.getByRole('button', { name: '刷新', exact: true })).toBeDisabled();
      finishInitial();
      await expect(panel.getByRole('alert')).toContainText('HTTP 503');
      initialFailurePending = false;
      await press(panel.getByRole('button', { name: '重试', exact: true }));
      const details = panel.getByRole('button', { name: /查看明细 · 合成账号/ });
      await press(details);
      const signals = panel.getByRole('list', { name: '合成账号的接口异常明细' });
      await expect(signals).toContainText('农场访问频率偏高');
      await expect(signals).toContainText('GET /api/farm/friend/list');
      await expect(signals).toContainText('POST /api/steal');
      await expect(signals).toContainText('偷菜权限受限');
      await expect(signals.locator('li').first().locator('time')).toHaveText([
        '11:01:00.000',
        '11:00:59.988',
        '11:00:58.000',
        '11:00:52.000',
        '11:00:48.000',
      ]);
      await expect(signals.locator('li').nth(1).locator('time')).toHaveText('11:01:00.000');
      await expect(panel.getByRole('button', { name: /收起明细 · 合成账号/ })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await expect(panel.getByText(`账号 ID ${accountId}`)).toBeVisible();
      await expect(panel.getByText('100 次异常', { exact: true }).first()).toBeVisible();
      await expect(panel.getByText('1 次异常', { exact: true })).toBeVisible();
      expect(
        await panel.evaluate(
          (element) =>
            element.scrollWidth <= element.clientWidth + 1 &&
            document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({ path: info.outputPath('api-access.png') });

      const scroll = panel.locator('xpath=ancestor::*[@data-radix-scroll-area-viewport][1]');
      const track = scroll.locator('..').locator('[data-orientation="vertical"]').first();
      if (!hasTouch) await scroll.hover();
      await expect(track).toHaveCSS('visibility', hasTouch ? 'hidden' : 'visible');
      if (!hasTouch) await expect(track).toHaveCSS('opacity', '1');
      await scrollToEnd(page, scroll, hasTouch);
      const retry = panel.getByRole('button', { name: '重试异常记录' });
      await retry.scrollIntoViewIfNeeded();
      await expect(retry).toBeInViewport({ ratio: 1 });
      if (hasTouch) {
        await expect
          .poll(() =>
            scroll.evaluate(async (element) => {
              const start = element.scrollTop;
              for (let frame = 0; frame < 12; frame++) await new Promise(requestAnimationFrame);
              return element.scrollTop === start;
            }),
          )
          .toBe(true);
      }
      await expect(panel.getByText('合成账号', { exact: true })).toHaveCount(1);
      await press(retry);
      await expect(panel.getByText('下一页账号')).toBeVisible();
      await expect(panel.getByText('已全部加载')).toBeVisible();
      await expect(panel.getByText('合成账号', { exact: true })).toHaveCount(1);
      expect(nextRequests).toBe(2);

      const date = panel.getByRole('combobox', { name: '日期（北京时间）' });
      await date.scrollIntoViewIfNeeded();
      await press(date);
      await expect(page.getByRole('option', { name: /^昨天/ })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(date).toBeFocused();
      if (hasTouch) {
        await press(date);
        await page.getByRole('option', { name: /^昨天/ }).tap();
      } else {
        await date.press('Enter');
        await expect(page.getByRole('option', { name: /^今天/ })).toBeFocused();
        await page.keyboard.press('ArrowDown');
        await expect(page.getByRole('option', { name: /^昨天/ })).toBeFocused();
        await page.keyboard.press('Enter');
      }
      const empty = panel.getByText('当天暂无异常记录', { exact: true });
      await expect(empty).toBeVisible();
      await panel.getByRole('textbox', { name: '账号 ID' }).fill('invalid');
      await press(panel.getByRole('button', { name: '筛选', exact: true }));
      await expect(panel.getByRole('alert')).toHaveText('请输入有效的账号 ID');
      await panel.getByRole('textbox', { name: '账号 ID' }).fill('300');
      await press(panel.getByRole('button', { name: '筛选', exact: true }));
      await expect(panel.getByText('该账号当天暂无异常记录')).toBeVisible();
      await panel.getByRole('textbox', { name: '账号 ID' }).fill(belowThresholdId);
      await press(panel.getByRole('button', { name: '筛选', exact: true }));
      await expect(panel.getByText('1 次异常', { exact: true })).toBeVisible();
      const target = panel.getByRole('button', { name: /弹验证 · 首次异常/ });
      const writes: string[] = [];
      let release!: () => void;
      const pending = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/gift/verification/require?*', async (route) => {
        expect(route.request().method()).toBe('POST');
        writes.push(new URL(route.request().url()).search);
        await pending;
        return route.fulfill({
          json:
            writes.length === 1 ? { code: 50001, message: '提交失败' } : { code: 0, data: true },
        });
      });
      if (!hasTouch) await target.hover();
      expect((await target.boundingBox())!.height).toBe(hasTouch ? 44 : 32);
      await press(target);
      const dialog = page.getByRole('dialog', { name: '要求验证' });
      await expect(dialog).toContainText('首次异常（99）');
      await expect(dialog).toContainText('滑块验证');
      const body = dialog.getByRole('region');
      await expect(body).toHaveCSS('padding-right', hasTouch ? '20px' : '24px');
      expect(await body.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      await page.keyboard.press('Escape');
      await expect(target).toBeFocused();
      await target.press('Enter');
      await press(dialog.getByRole('button', { name: '关闭要求验证' }));
      await expect(target).toBeFocused();
      expect(writes).toHaveLength(0);
      await press(target);
      const confirm = dialog.locator('[type=submit]');
      await press(confirm);
      await expect(confirm).toBeDisabled();
      await expect(confirm.getByRole('status')).toBeVisible();
      release();
      await expect(dialog.getByRole('alert')).toContainText('提交失败');
      await press(confirm);
      await expect(page.getByText('已要求「首次异常」进行滑块验证')).toBeVisible();
      await expect(target).toBeFocused();
      expect(writes).toEqual(['?userId=99', '?userId=99']);
      await panel.getByRole('textbox', { name: '账号 ID' }).fill(accountId);
      await press(panel.getByRole('button', { name: '筛选', exact: true }));
      await expect(panel.getByText('合成账号', { exact: true })).toBeVisible();
      await expect(panel.getByText('下一页账号')).toHaveCount(0);
      await press(panel.getByRole('button', { name: '清空', exact: true }));
      await expect(empty).toBeVisible();
    });
  }

test('ordinary users cannot mount the API access monitor', async ({ page }) => {
  await setupAdmin(page, 'wechat', 'light', 'user');
  let monitorRequests = 0;
  page.on('request', (request) => {
    if (request.url().includes('/api/admin/api-access?')) monitorRequests++;
  });
  await page.goto('/admin/api-access');
  await expect(page.getByRole('alert')).toContainText('仅管理员可以访问此页面');
  await expect(page.getByRole('region', { name: '接口异常记录' })).toHaveCount(0);
  expect(monitorRequests).toBe(0);
});
