import { expect, type Locator } from '@playwright/test';

export async function checkTitleLayout(titles: Locator, mobile: boolean) {
  const badges = titles.getByRole('img');
  const names = ['天使投资人', '首席摸鱼官', '电玩少女', '汉堡大王', '躺平宗师'];
  await expect(badges).toHaveCount(names.length);
  for (const [index, name] of names.entries()) {
    await expect(badges.nth(index)).toHaveAccessibleName(name);
  }
  const levelBadge = badges.last();
  await expect(levelBadge.locator('image')).toHaveAttribute(
    'href',
    '/assets/chat-titles/level-5.svg',
  );
  await expect(levelBadge).toBeInViewport();
  expect(await titles.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await expect(titles).toHaveCSS('list-style-type', 'none');

  const firstBadge = (await badges.nth(0).boundingBox())!;
  const secondBadge = (await badges.nth(1).boundingBox())!;
  expect(secondBadge.x).toBeGreaterThan(firstBadge.x + firstBadge.width);
  expect(Math.abs(secondBadge.y - firstBadge.y)).toBeLessThanOrEqual(1);
  if (mobile) {
    expect((await levelBadge.boundingBox())!.y).toBeGreaterThan(firstBadge.y);
  } else {
    const lastCustomBadge = (await badges.nth(3).boundingBox())!;
    expect(Math.abs(lastCustomBadge.y - firstBadge.y)).toBeLessThanOrEqual(1);
  }
}
