import { expect, type Locator, type Page } from '@playwright/test';

export async function swipePetContent(
  page: Page,
  viewport: Locator,
  start: 'bottom' | 'center' = 'bottom',
) {
  const session = await page.context().newCDPSession(page);
  const { x, y, width, height } = (await viewport.boundingBox())!;
  const touch = { x: x + width / 2, y: y + (start === 'center' ? height / 2 : height - 40) };
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [touch] });
    for (let step = 1; step <= 5; step++) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ ...touch, y: touch.y - step * 44 }],
      });
      await page.waitForTimeout(40);
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}
export async function assertCampBackdrop(page: Page) {
  const camp = page.getByRole('region', { name: '伙伴营地', exact: true });
  const frame = await camp.evaluate((el) => {
    const workspace = el.firstElementChild!;
    const style = getComputedStyle(workspace);
    const outer = el.getBoundingClientRect();
    const inner = workspace.getBoundingClientRect();
    const bag = el.querySelector('aside')!.getBoundingClientRect();
    return {
      canvas: getComputedStyle(el).backgroundImage,
      gradient: style.backgroundImage,
      radius: parseFloat(style.borderRadius),
      margins: [
        inner.left - outer.left,
        outer.right - inner.right,
        inner.top - outer.top,
        outer.bottom - inner.bottom,
      ],
      bottom: inner.bottom - bag.bottom,
      inset: parseFloat(style.paddingBottom),
    };
  });
  expect(frame.canvas).toBe('none');
  expect(frame.gradient).toContain('gradient');
  expect(frame.radius).toBeGreaterThanOrEqual(24);
  expect(Math.min(...frame.margins)).toBeGreaterThanOrEqual(8);
  expect(Math.abs(frame.bottom - frame.inset)).toBeLessThanOrEqual(1);
}

export async function assertPetLayout(page: Page) {
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  const dialog = page.getByRole('dialog').last();
  if (await dialog.count()) {
    const result = await dialog.evaluate((element) => {
      const viewport = element.querySelector<HTMLElement>('[data-radix-scroll-area-viewport]');
      if (!viewport) return null;
      const root = viewport.parentElement!;
      const content = viewport.firstElementChild!;
      const body = content.firstElementChild!;
      return {
        padding: parseFloat(getComputedStyle(viewport).paddingRight),
        width: viewport.clientWidth,
        contentWidth: viewport.scrollWidth,
        rightGap: root.getBoundingClientRect().right - body.getBoundingClientRect().right,
        topGap: body.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
        dialogRight: element.getBoundingClientRect().right,
        dialogLeft: element.getBoundingClientRect().left,
      };
    });
    if (result) {
      expect(result.padding).toBeGreaterThanOrEqual(page.viewportSize()!.width <= 760 ? 20 : 24);
      expect(result.rightGap).toBeGreaterThanOrEqual(page.viewportSize()!.width <= 760 ? 20 : 24);
      expect(result.contentWidth).toBeLessThanOrEqual(result.width + 1);
      expect(result.dialogLeft).toBeGreaterThanOrEqual(0);
      expect(result.dialogRight).toBeLessThanOrEqual(page.viewportSize()!.width);
    }
  }
}
