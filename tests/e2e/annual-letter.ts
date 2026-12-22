import { expect, type Locator, type Page } from '@playwright/test';
import { scrollRegion } from './account-menu-layout';
import { report } from './annual-moment';
import { checkLayout } from './annual-poster';

export async function checkLetterAndPoem(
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
  await expect(dialog).toContainText('岛主来信 · 9 / 11');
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

  await checkShortScreen(page, dialog, mobile, signature, switchAppearance, restoreAppearance);
  await checkPoem(dialog, mobile);
  await capture('poem');
  const lastVerse = region.getByText('拓马长枪定乾坤。');
  await checkShortScreen(page, dialog, mobile, lastVerse, switchAppearance, restoreAppearance);
}

async function checkShortScreen(
  page: Page,
  dialog: Locator,
  mobile: boolean,
  end: Locator,
  switchAppearance: () => Promise<void>,
  restoreAppearance: () => Promise<void>,
) {
  const region = dialog.getByRole('region', { name: '年终总结正文' });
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
  await expect(end).toBeAttached();
  expect(await region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  await restoreAppearance();
  await region.press('End');
  await expect(end).toBeInViewport({ ratio: 1 });
  await checkLayout(dialog, mobile);
  await page.setViewportSize(original);
}

export async function checkPoem(dialog: Locator, mobile: boolean) {
  const next = dialog.getByRole('button', { name: '再聊两句', exact: true });
  await expect(next).toBeInViewport({ ratio: 1 });
  expect((await next.boundingBox())!.height).toBe(mobile ? 44 : 32);
  if (mobile) await next.tap();
  else {
    await next.hover();
    await next.press('Enter');
  }
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(dialog).toContainText('再聊两句 · 10 / 11');
  await expect(region.getByRole('heading')).toHaveCount(0);
  await expect(region).toContainText('对了，老朋友，这一年过得还好吗？');
  await expect(region).toContainText('最后，送你一段诗，咱俩共勉。');
  expect(await region.locator('blockquote p').allInnerTexts()).toEqual([
    '未曾清贫难成人，\n不经打击老天真。',
    '自古英雄出炼狱，\n从来富贵入凡尘。',
    '醉生梦死谁成器，\n拓马长枪定乾坤。',
  ]);
  await expect(region.locator('svg svg')).toHaveCount(1);
  await expect(dialog.getByRole('button', { name: '生成海报' })).toHaveCount(0);
  expect(await region.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeLessThanOrEqual(1);
  await checkLayout(dialog, mobile);
}

export async function checkRevisit(dialog: Locator, mobile: boolean) {
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  const press = async (name: string) => {
    const button = dialog.getByRole('button', { name, exact: true });
    if (mobile) await button.tap();
    else await button.click();
  };
  await press('回看');
  await expect(region).toContainText('对了，老朋友，这一年过得还好吗？');
  await press('回看');
  await expect(region.getByRole('heading')).toHaveText('岛主给岛民的一封信');
  await press('回看');
  await expect(region).toContainText('累计赞助王');
  await press('回看');
  await expect(region).toContainText('合成称号95');
  await press('全岛之最');
  await press('岛主来信');
  await press('再聊两句');
}
