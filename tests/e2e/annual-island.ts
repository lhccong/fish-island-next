import { expect, type Locator, type Page } from '@playwright/test';
import { scrollRegion } from './account-menu-layout';
import { checkLayout } from './annual-poster';

export const island = {
  asOf: '2026-12-15T10:22:00+08:00',
  records: [
    { kind: 'sponsor', name: '橘灯', metric: '1280.50' },
    { kind: 'tipper', name: '山茶', metric: '4321' },
    { kind: 'early', name: '晨星', metric: '05:00:09' },
    { kind: 'late', name: '睡不着的鲸', metric: '04:57:16' },
    { kind: 'packets', name: '糖罐', metric: '32' },
  ],
};

export async function checkIsland(
  dialog: Locator,
  mobile: boolean,
  capture: (name: string) => Promise<void>,
) {
  const button = dialog.getByRole('button', { name: '全岛之最', exact: true });
  if (mobile) await button.tap();
  else await button.press('Enter');
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(dialog).toContainText('全岛之最 · 8 / 10');
  await expect(dialog.locator('footer time')).toHaveText('截至 12月15日 10:22');
  await expect(region.locator('dt')).toHaveText([
    '累计赞助王',
    '鱼小圈打赏王',
    '早起第一人',
    '熬夜冠军',
    '凌晨红包王',
  ]);
  await expect(region.locator('dd span')).toHaveText(island.records.map((r) => r.name));
  await expect(region.locator('dd b')).toHaveText([
    '1,280.50 元',
    '4,321 积分',
    '05:00:09 发言',
    '04:57:16 发言',
    '32 个红包',
  ]);
  await checkLayout(dialog, mobile);
  expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
  await capture('island');
}

export async function checkLongIsland(
  page: Page,
  dialog: Locator,
  mobile: boolean,
  report: object,
  open: () => Promise<void>,
) {
  const long = '合成昵称'.repeat(15);
  const partial = {
    asOf: island.asOf,
    records: island.records.slice(0, 4).map((record) => ({ ...record, name: long })),
  };
  await page.route('**/api/user/annual-report', (route) =>
    route.fulfill({
      json: { code: 0, data: { year: 2026, report: { ...report, island: partial } } },
    }),
  );
  await open();
  for (const title of [
    '鱼小圈',
    '红包与心意',
    '农场来客',
    '伙伴冒险',
    '积分日历',
    '我的称号',
    '全岛之最',
  ]) {
    const next = dialog.getByRole('button', { name: title, exact: true });
    if (mobile) await next.tap();
    else await next.click();
  }
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(region.locator('dd').first()).toContainText(long);
  await expect(region.locator('dd').last()).toHaveText('暂无记录');
  await expect(region.locator('dl div').first()).toHaveCSS('animation-name', 'none');
  await checkLayout(dialog, mobile);
  await region.focus();
  const track = dialog.locator('[data-orientation=vertical]');
  if (mobile) await expect(track).toBeHidden();
  else await expect(track).toHaveCSS('opacity', '1');
  await scrollRegion(page, region, mobile);
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await region.press('End');
  await expect(region.locator('dd').last()).toBeInViewport();
  await checkLayout(dialog, mobile);
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
}
