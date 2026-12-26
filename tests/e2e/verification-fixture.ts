import { expect, type Page, type Locator } from '@playwright/test';

export async function slide(
  page: Page,
  slider: Locator,
  mobile: boolean,
  beforeRelease?: () => Promise<void>,
) {
  await slider.scrollIntoViewIfNeeded();
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  const end = box.x + box.width / 2;
  if (!mobile) {
    await page.mouse.move(box.x + 8, y);
    await page.mouse.down();
    await page.mouse.move(end, y, { steps: 8 });
    await beforeRelease?.();
    if (!beforeRelease) await page.mouse.move(end, box.y + box.height + 4);
    await page.mouse.up();
  } else await dragTouch(page, box.x + 8, y, end - box.x - 8, 0, beforeRelease);
}

export async function cancelSlide(page: Page, slider: Locator, mobile: boolean) {
  const box = (await slider.boundingBox())!;
  const y = box.y + box.height / 2;
  const end = box.x + box.width / 2;
  if (mobile) {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: box.x + 8, y }],
    });
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: end, y }],
    });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.move(box.x + 8, y);
    await page.mouse.down();
    await page.mouse.move(end, y);
    await page.mouse.move(box.x, y);
    await page.mouse.up();
    await expect(slider).toHaveValue('0');
  }
  await expect(slider).toBeEnabled();
}

async function dragTouch(
  page: Page,
  x: number,
  y: number,
  dx: number,
  dy: number,
  beforeRelease?: () => Promise<void>,
) {
  const touch = await page.context().newCDPSession(page);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 6; i++) {
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }],
    });
  }
  await beforeRelease?.();
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await touch.detach();
}

export async function puzzleImages(page: Page) {
  return page.evaluate(() => {
    const image = (piece: boolean) => {
      const canvas = document.createElement('canvas');
      canvas.width = piece ? 50 : 310;
      canvas.height = 155;
      const ctx = canvas.getContext('2d')!;
      if (!piece) {
        ctx.fillStyle = '#7aa6bb';
        ctx.fillRect(0, 0, 310, 155);
      }
      ctx.fillStyle = piece ? '#e7f2ea' : '#415365';
      ctx.fillRect(piece ? 0 : 130, 50, 50, 50);
      return canvas.toDataURL().split(',')[1];
    };
    return { background: image(false), piece: image(true) };
  });
}

export async function checkPuzzleScroll(
  page: Page,
  region: Locator,
  slider: Locator,
  refresh: Locator,
  isMobile: boolean,
) {
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: 308 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  await region.focus();
  // 连续几帧位置相同仍可能处于浏览器的滚动动画中，等实际滚动结束后再按 Home。
  const scroll = isMobile
    ? null
    : await region.evaluateHandle((el) => ({
        end: new Promise<void>((resolve) => {
          el.addEventListener('scrollend', () => resolve(), { once: true });
        }),
      }));
  if (isMobile) {
    const box = (await region.boundingBox())!;
    await dragTouch(page, box.x + box.width / 2, box.y + box.height * 0.85, 0, -box.height * 0.72);
  } else await region.press('End');
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const rail = region.locator('..').locator('[data-orientation="vertical"]');
  if (isMobile) await expect(rail).toBeHidden();
  else await expect(rail).toHaveCSS('opacity', '1');
  await expect(refresh).toBeInViewport();
  if (scroll) {
    await scroll.evaluate(({ end }) => end);
    await scroll.dispose();
  } else {
    // 触屏模拟结束后可能没有 scrollend，等惯性滚动稳定。
    await region.evaluate(
      (el) =>
        new Promise<void>((resolve) => {
          let previous = el.scrollTop;
          let stable = 0;
          function frame() {
            stable = previous === el.scrollTop ? stable + 1 : 0;
            previous = el.scrollTop;
            if (stable >= 4) resolve();
            else requestAnimationFrame(frame);
          }
          requestAnimationFrame(frame);
        }),
    );
  }
  await region.focus();
  await expect(region).toBeFocused();
  await page.keyboard.press('Home');
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(0);
  await slider.focus();
  await expect(slider).toBeInViewport();
  await page.setViewportSize(viewport);
}
