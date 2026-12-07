import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

test.setTimeout(90_000);
test.use({ serviceWorkers: 'block' });

const largeImage = readFileSync(
  new URL('../../public/skins/pixel-island/harbor.png', import.meta.url),
);
const imageUrl = (id: number) => `https://circle-images.test/${id}.png`;
const cors = { 'access-control-allow-origin': '*' };
const records = Array.from({ length: 12 }, (_, index) => ({
  id: String(index + 1),
  userId: '456',
  userName: `合成岛友 ${index + 1}`,
  content: '大图滚动验证',
  createTime: '2026-11-29 10:00:00',
  mediaJson: (index === 3 ? [4, 13] : [index + 1]).map((id) => ({
    type: 'image',
    url: imageUrl(id),
  })),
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

async function verifyPreview(page: Page, image: Locator, id: number, mobile: boolean) {
  await (mobile ? image.tap() : image.click());
  const viewer = page.getByRole('dialog', { name: '图片预览', exact: true });
  await expect(viewer.getByRole('img', { name: '动态原图' })).toHaveAttribute('src', imageUrl(id));
  const close = viewer.getByRole('button', { name: '关闭图片预览', exact: true });
  await (mobile ? close.tap() : page.keyboard.press('Escape'));
  await expect(viewer).toBeHidden();
  await expect(image).toBeFocused();
}

async function verifyThumbnail(image: Locator, square = false) {
  await expect(image).toHaveCSS('object-fit', 'cover');
  await expect(image).toHaveCSS('object-position', '50% 50%');
  await expect(image.locator('..')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
  const layout = await image.evaluate((img) => {
    const rect = img.getBoundingClientRect();
    const slot = img.parentElement!.getBoundingClientRect();
    return {
      fillsSlot:
        rect.x === slot.x &&
        rect.y === slot.y &&
        rect.width === slot.width &&
        rect.height === slot.height,
      squareError: Math.abs(rect.width - rect.height),
      width: rect.width,
      height: rect.height,
    };
  });
  expect(layout.fillsSlot).toBe(true);
  expect(layout.width).toBeGreaterThanOrEqual(44);
  expect(layout.height).toBeGreaterThanOrEqual(44);
  if (square) expect(layout.squareError).toBeLessThan(1);
}

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: square image grids and stable scrolling`, async ({ page }, info) => {
      let releaseFirstImage!: () => void;
      const firstImageDelay = new Promise<void>((resolve) => {
        releaseFirstImage = resolve;
      });
      let releaseList!: () => void;
      const listDelay = new Promise<void>((resolve) => {
        releaseList = resolve;
      });
      let phase: 'error' | 'empty' | 'ready' = 'error';
      const requested = new Set<string>();
      await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route('**/api/moments/list', async (route) => {
          if (phase === 'error') {
            await listDelay;
            return route.fulfill({ status: 503 });
          }
          const items = phase === 'empty' ? [] : records;
          return route.fulfill({
            json: { code: 0, data: { records: items, total: items.length } },
          });
        });
        await page.route('https://circle-images.test/*.png', async (route) => {
          const url = route.request().url();
          requested.add(url);
          if (url === imageUrl(13) && route.request().resourceType() === 'fetch')
            return route.abort('failed');
          if (url === imageUrl(1)) await firstImageDelay;
          if (url === imageUrl(2)) return route.fulfill({ status: 404, headers: cors });
          if (url === imageUrl(1) || url === imageUrl(records.length))
            return route.fulfill({ headers: cors, contentType: 'image/png', body: largeImage });
          const height = [imageUrl(3), imageUrl(4)].includes(url) ? 600 : 200;
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="${height}"><rect width="100%" height="100%" fill="teal"/><circle cx="150" cy="28" r="20" fill="white"/><circle cx="150" cy="${height - 28}" r="20" fill="white"/></svg>`,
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
        await expect(
          viewport.getByText(sidebar ? '正在加载动态…' : '正在加载鱼小圈…'),
        ).toBeVisible();
        releaseList();
        const retry = viewport.getByRole('button', { name: '重试动态', exact: true });
        await expect(retry).toBeVisible();
        phase = 'empty';
        await (mobile ? retry.tap() : retry.click());
        await expect(viewport.getByText('还没有动态，分享第一条摸鱼日常吧')).toBeVisible();
        phase = 'ready';
        const refresh = page.getByRole('button', { name: '刷新动态', exact: true });
        await (mobile ? refresh.tap() : refresh.click());
        const buttons = viewport.getByRole('button', { name: '查看图片 1', exact: true });
        await expect(buttons).toHaveCount(records.length);
        const first = buttons.first();
        await expect(first).toBeInViewport();
        await expect(first.getByRole('status')).toHaveText('加载图片…');
        await expect.poll(() => requested.has(imageUrl(1))).toBe(true);
        const initialHeight = (await first.boundingBox())!.height;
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
          await expect(buttons.nth(unseen).locator('canvas')).toHaveCount(0);
          expect(requested.has(imageUrl(unseen + 1))).toBe(false);
          expect(initialHeight).toBeLessThanOrEqual(160);
        } else {
          await expect(first.locator('img')).toHaveAttribute('loading', 'lazy');
        }

        releaseFirstImage();
        await expect(first.getByRole('status')).toHaveCount(0);
        if (sidebar) {
          await verifyThumbnail(first.getByRole('img'));
          expect((await first.boundingBox())!.height).toBe(initialHeight);
        } else {
          await expect(first.locator('img')).toHaveCSS('object-fit', 'contain');
          expect(await first.locator('img').evaluate((img) => img.naturalWidth)).toBeGreaterThan(
            2000,
          );
        }
        const scrollTop = await viewport.evaluate((node) => node.scrollTop);
        await scrollFromImage(page, first, mobile);
        await expect
          .poll(() => viewport.evaluate((node) => node.scrollTop))
          .toBeGreaterThan(scrollTop);
        const scrollbar = viewport.locator('..').locator('[data-orientation="vertical"]');
        await expect(scrollbar).toHaveCSS('visibility', mobile ? 'hidden' : 'visible');
        await expect(buttons.nth(1).getByRole('alert')).toHaveText('图片未能加载，点击查看');
        if (!mobile) await expect(scrollbar).toHaveCSS('opacity', '1');

        const portrait = buttons.nth(2);
        await portrait.scrollIntoViewIfNeeded();
        await expect(portrait.getByRole('status')).toHaveCount(0);
        const portraitImage = portrait.getByRole('img');
        if (sidebar) {
          await verifyThumbnail(portraitImage);
        } else {
          await expect(portraitImage).toHaveCSS('object-fit', 'contain');
          expect(await portrait.locator('img').evaluate((image) => image.naturalHeight)).toBe(600);
        }
        const secondImage = viewport.getByRole('button', { name: '查看图片 2', exact: true });
        await secondImage.scrollIntoViewIfNeeded();
        await expect(buttons.nth(3).getByRole('status')).toHaveCount(0);
        await expect(secondImage.getByRole('status')).toHaveCount(0);
        await verifyThumbnail(buttons.nth(3).getByRole('img'), true);
        await verifyThumbnail(secondImage.getByRole('img'), true);
        if (sidebar)
          await expect(secondImage.getByRole('img')).toHaveAttribute('src', imageUrl(13));
        const beforePairPreview = await viewport.evaluate((node) => node.scrollTop);
        await verifyPreview(page, secondImage, 13, mobile);
        expect(await viewport.evaluate((node) => node.scrollTop)).toBeCloseTo(beforePairPreview, 0);
        if (skin.id === 'moyu-island')
          await page.screenshot({ path: info.outputPath('circle-images.png') });

        expect(await viewport.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
        if (!mobile) {
          const previewButton = sidebar ? buttons.last() : first;
          if (sidebar) await viewport.press('End');
          await previewButton.scrollIntoViewIfNeeded();
          await expect(previewButton.getByRole('status')).toHaveCount(0);
          await expect(previewButton).toBeInViewport({ ratio: 0.95 });
          const beforePreview = await viewport.evaluate((node) => node.scrollTop);
          await verifyPreview(page, previewButton, sidebar ? records.length : 1, mobile);
          expect(
            await viewport.evaluate(
              (node, previous) => Math.abs(node.scrollTop - previous),
              beforePreview,
            ),
          ).toBeLessThanOrEqual(2);
        }
      } finally {
        releaseList();
        releaseFirstImage();
      }
    });

    if (!['moyu-island', 'pixel-island'].includes(skin.id)) continue;
    test(`${skin.id} ${mode}: compact thumbnails use file size and bound concurrent work`, async ({
      page,
    }) => {
      test.skip(page.viewportSize()!.width <= 760, 'The compact chat sidebar is desktop only');
      const requested = new Set<string>();
      let releaseImages!: () => void;
      const imageDelay = new Promise<void>((resolve) => {
        releaseImages = resolve;
      });
      const media = [21, 22, 23].map((id) => ({ type: 'image', url: imageUrl(id) }));
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="teal"/></svg>';
      const atThreshold = svg.padEnd(1024 * 1024);
      try {
        const fixture = await setupChatMenu(page, skin.id, mode, 'user', async () => {
          await page.route('**/api/moments/list', (route) =>
            route.fulfill({
              json: {
                code: 0,
                data: {
                  records: [{ ...records[0], mediaJson: media }, ...records.slice(1)],
                  total: records.length,
                },
              },
            }),
          );
          await page.route('https://circle-images.test/*.png', async (route) => {
            const url = route.request().url();
            if (!media.some((item) => item.url === url))
              return route.fulfill({ status: 404, headers: cors });
            requested.add(url);
            await imageDelay;
            if (url === imageUrl(21))
              return route.fulfill({ contentType: 'image/png', headers: cors, body: largeImage });
            return route.fulfill({
              contentType: 'image/svg+xml',
              headers: cors,
              body: url === imageUrl(22) ? atThreshold : `${atThreshold} `,
            });
          });
        });
        const draft = page.getByRole('textbox', { name: '消息草稿', exact: true });
        const initialChat = fixture.stats();
        await draft.fill('合成聊天草稿');
        const viewport = page.getByRole('region', { name: '海岛动态滚动区', exact: true });
        const post = viewport.getByRole('article', { name: '合成岛友 1的动态', exact: true });
        const tiles = post.getByRole('button', { name: /查看图片/ });
        await expect(tiles.getByRole('status')).toHaveCount(3);
        await expect.poll(() => requested.size).toBe(2);
        await draft.pressSequentially('12345');
        fixture.push('1001', '大图等待时收到的合成消息');
        await expect(page.getByText('大图等待时收到的合成消息', { exact: true })).toBeVisible();
        await expect(draft).toHaveText('合成聊天草稿12345');
        expect(requested.size).toBe(2);
        releaseImages();
        await expect(tiles.getByRole('img')).toHaveCount(3);
        await expect(tiles.first().locator('canvas')).toHaveAttribute('width', '384');
        expect(
          await tiles
            .nth(1)
            .locator('img')
            .evaluate((img) => img.naturalWidth),
        ).toBe(480);
        await expect(tiles.nth(2).locator('canvas')).toHaveAttribute('width', '384');
        await expect(tiles.nth(2).locator('canvas')).toHaveAttribute('height', '192');
        await verifyPreview(page, tiles.first(), 21, false);
        await viewport.getByRole('article').last().scrollIntoViewIfNeeded();
        await expect(tiles.locator('canvas')).toHaveCount(0);
        expect(fixture.stats().connections).toBe(initialChat.connections);
        expect(fixture.stats().historyRequests).toBe(initialChat.historyRequests);
      } finally {
        releaseImages();
      }
    });
  }
}
