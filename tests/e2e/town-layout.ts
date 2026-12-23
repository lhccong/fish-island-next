import { expect, type Page } from '@playwright/test';
export const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true });
export async function fit(page: Page) {
  const root = page.getByRole('region', { name: '摸鱼小镇', exact: true });
  expect(
    await root.evaluate((el) =>
      [el, ...el.querySelectorAll('div,button,header,nav')]
        .filter(
          (item) =>
            !item.closest('[aria-label="小镇地图"]') &&
            (item.scrollWidth > item.clientWidth + 1 ||
              item.getBoundingClientRect().right > innerWidth + 1 ||
              item.getBoundingClientRect().left < 0),
        )
        .map((el) => el.className),
    ),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
