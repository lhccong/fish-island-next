import { expect, type Locator, type Page } from '@playwright/test';
import { scrollRegion } from './account-menu-layout';
import { report } from './annual-moment';
import { checkLayout } from './annual-poster';

export async function checkLetter(
  page: Page,
  dialog: Locator,
  mobile: boolean,
  capture: (name: string) => Promise<void>,
  switchAppearance: () => Promise<void>,
  restoreAppearance: () => Promise<void>,
) {
  const next = dialog.getByRole('button', { name: '岛主来信' });
  await expect(next).toBeInViewport({ ratio: 1 });
  expect((await next.boundingBox())!.height).toBe(mobile ? 44 : 32);
  if (mobile) await next.tap();
  else {
    await next.hover();
    await next.press('Enter');
  }
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  const signature = region.getByText('摸鱼岛-聪', { exact: true });
  await expect(dialog).toContainText('岛主来信 · 9 / 10');
  await expect(dialog.locator('footer time')).toHaveCount(0);
  await expect(region.getByRole('heading')).toHaveText('岛主给岛民的一封信');
  await expect(region).toContainText('亲爱的' + report.nickname + '：');
  await expect(region).toContainText('这次，换我先说「明年见」！');
  await expect(region.locator('svg svg')).toHaveCount(1);
  await expect(signature).toBeInViewport({ ratio: 1 });
  expect(await region.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
  await checkLayout(dialog, mobile);
  await capture('letter');

  const original = page.viewportSize()!;
  await page.setViewportSize({ ...original, height: mobile ? 490 : 410 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  await region.focus();
  const track = dialog.locator('[data-orientation=vertical]');
  if (mobile) await expect(track).toBeHidden();
  else await expect(track).toHaveCSS('opacity', '1');
  await scrollRegion(page, region, mobile);
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await checkLayout(dialog, mobile);
  await switchAppearance();
  await expect(region).toContainText('亲爱的' + report.nickname + '：');
  expect(await region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await restoreAppearance();
  await region.press('End');
  await expect(signature).toBeInViewport({ ratio: 1 });
  await checkLayout(dialog, mobile);
  await page.setViewportSize(original);
}
