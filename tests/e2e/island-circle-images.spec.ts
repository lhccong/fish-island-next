import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

test.setTimeout(60_000);

const largeImage = readFileSync(
  new URL('../../public/skins/pixel-island/harbor.png', import.meta.url),
);
const imageUrl = (id: number) => `https://circle-images.test/${id}.png`;
const records = Array.from({ length: 12 }, (_, index) => ({
  id: String(index + 1),
  userId: '456',
  userName: `合成岛友 ${index + 1}`,
  content: '大图滚动验证',
  createTime: '2026-11-29 10:00:00',
  mediaJson: [{ type: 'image', url: imageUrl(index + 1) }],
}));

async function scrollFromImage(page: Page, image: Locator, mobile: boolean) {
  const bounds = (await image.boundingBox())!;
  const x = Math.round(bounds.x + bounds.width / 2);
  const y = Math.round(bounds.y + bounds.height / 2);
  if (!mobile) {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 160);
    return;
  }
  const session = await page.context().newCDPSession(page);
  try {
    await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (const distance of [15, 30, 45, 60, 75])
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y - distance }],
      });
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  } finally {
    await session.detach();
  }
}

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: large images preserve scrolling and original preview`, async ({
      page,
    }, info) => {
      let releaseFirstImage!: () => void;
      const firstImageDelay = new Promise<void>((resolve) => {
        releaseFirstImage = resolve;
      });
      const requested = new Set<string>();
      await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/moments/list', (route) =>
          route.fulfill({ json: { code: 0, data: { records, total: records.length } } }),
        );
        await page.route('https://circle-images.test/*.png', async (route) => {
          const url = route.request().url();
          requested.add(url);
          if (url === imageUrl(1)) await firstImageDelay;
          if (url === imageUrl(2)) return route.fulfill({ status: 404 });
          if (url === imageUrl(1) || url === imageUrl(records.length))
            return route.fulfill({ contentType: 'image/png', body: largeImage });
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="200"><rect width="300" height="200" fill="teal"/></svg>',
          });
        });
      });
      try {
        const mobile = page.viewportSize()!.width <= 760;
        const sidebar = !mobile && ['moyu-island', 'pixel-island'].includes(skin.id);
        if (!sidebar) await page.goto('/moments/fish-circle', { waitUntil: 'domcontentloaded' });
        const viewport = page.getByRole('region', {
          name: sidebar ? '海岛动态滚动区' : '鱼小圈列表滚动区',
          exact: true,
        });
        const buttons = viewport.getByRole('button', { name: '查看图片 1', exact: true });
        await expect(buttons).toHaveCount(records.length);
        const first = buttons.first();
        await expect(first).toBeInViewport();
        await expect(first.getByRole('status')).toHaveText('加载图片…');
        await expect.poll(() => requested.has(imageUrl(1))).toBe(true);
        if (sidebar) {
          const unseen = await buttons.evaluateAll((nodes) =>
            nodes.findIndex((node) => {
              const viewport = node.closest('[data-radix-scroll-area-viewport]')!;
              const distance =
                node.getBoundingClientRect().top - viewport.getBoundingClientRect().bottom;
              return distance > 200 && distance < 800;
            }),
          );
          expect(unseen).toBeGreaterThan(0);
          await expect(buttons.nth(unseen).locator('img')).toHaveCount(0);
          expect(requested.has(imageUrl(unseen + 1))).toBe(false);
        } else {
          await expect(first.locator('img')).toHaveAttribute('loading', 'lazy');
        }
        const initialHeight = (await first.boundingBox())!.height;

        await scrollFromImage(page, first, mobile);
        await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
        const scrollbar = viewport.locator('..').locator('[data-orientation="vertical"]');
        await expect(scrollbar).toHaveCSS('visibility', mobile ? 'hidden' : 'visible');
        await expect(viewport.getByRole('alert')).toHaveText('图片未能加载，点击查看');
        if (!mobile) await expect(scrollbar).toHaveCSS('opacity', '1');

        releaseFirstImage();
        await expect(first.getByRole('status')).toHaveCount(0);
        if (sidebar) {
          await expect(first.locator('img')).toHaveAttribute('decoding', 'async');
          expect((await first.boundingBox())!.height).toBe(initialHeight);
        }

        const previewButton = sidebar ? buttons.last() : first;
        if (sidebar) await viewport.press('End');
        else await previewButton.scrollIntoViewIfNeeded();
        await expect(previewButton).toBeInViewport();
        await expect(previewButton.getByRole('status')).toHaveCount(0);
        expect(
          await previewButton.locator('img').evaluate((img) => img.naturalWidth),
        ).toBeGreaterThan(2000);
        expect(await viewport.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
        const beforePreview = await viewport.evaluate((node) => node.scrollTop);
        if (skin.id === 'moyu-island')
          await page.screenshot({ path: info.outputPath('circle-images.png') });
        await (mobile ? previewButton.tap() : previewButton.click());
        const viewer = page.getByRole('dialog', { name: '图片预览', exact: true });
        await expect(viewer.getByRole('img', { name: '动态原图' })).toHaveAttribute(
          'src',
          imageUrl(sidebar ? records.length : 1),
        );
        const close = viewer.getByRole('button', { name: '关闭图片预览', exact: true });
        await (mobile ? close.tap() : page.keyboard.press('Escape'));
        await expect(viewer).toBeHidden();
        await expect(previewButton).toBeFocused();
        if (sidebar) expect(await viewport.evaluate((node) => node.scrollTop)).toBe(beforePreview);
      } finally {
        releaseFirstImage();
      }
    });
  }
}
