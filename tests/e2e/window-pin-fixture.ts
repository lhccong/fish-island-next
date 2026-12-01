import { expect, type Locator, type Page } from '@playwright/test';

export async function verifyWindowPin(page: Page, window: Locator, resume: Locator) {
  const { width, height } = page.viewportSize()!;
  const mobile = width <= 760;
  const activate = (element: Locator) => (mobile ? element.tap() : element.click());
  const outside = async () => {
    const strip = page.locator('[data-window-outside]:visible');
    if (mobile && (await strip.count())) await strip.tap();
    else if (mobile) await page.touchscreen.tap(width - 2, height / 2);
    else await page.mouse.click(width - 2, height / 2);
  };
  const pin = window.getByRole('button', { name: '窗口置顶', exact: true });
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  const box = (await pin.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  if (mobile) await activate(pin);
  else {
    await pin.press('Space');
    await expect(pin).toBeFocused();
  }
  await expect(pin).toHaveAttribute('aria-pressed', 'true');
  await outside();
  await expect(window).toBeVisible();
  await activate(pin);
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
  await outside();
  await expect(window).toBeHidden();
  await expect(resume).toBeVisible();
  await expect(resume).toHaveText('');
  await activate(resume);
  await expect(window).toBeVisible();
  await expect(pin).toHaveAttribute('aria-pressed', 'false');
}
