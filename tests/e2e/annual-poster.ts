import { readFile } from 'node:fs/promises';
import { expect, type Locator, type Page, type TestInfo } from '@playwright/test';
import { scrollRegion } from './account-menu-layout';

export const host = {
  key: 'host',
  name: '气氛组组长',
  motto: '只要我接得住，就没有冷场的天。',
  reason: '你在聊天室发言 12,680 次，给岛上的日常配了一整年的旁白。',
};
export const quiet = {
  key: 'quiet',
  name: '听海旅人',
  motto: '找一片树荫，等一阵海风。',
  reason: '从注册到这份年报，已经过去了 1371 天。想来就来，慢慢逛也是一种摸鱼。',
};

export async function checkPersona(dialog: Locator, mobile: boolean, persona: typeof host) {
  const next = dialog.getByRole('button', { name: '摸鱼人格', exact: true });
  if (mobile) await next.tap();
  else {
    await next.focus();
    await next.press('Enter');
  }
  const region = dialog.getByRole('region', { name: '年终总结正文' });
  await expect(region.getByRole('heading')).toHaveText(persona.name);
  await expect(region).toContainText(persona.motto);
  await expect(region).toContainText(persona.reason);
  await expect(dialog).toContainText('摸鱼人格 · 10 / 10');
  await expect(region.locator('svg svg')).toHaveCount(1);
  expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
  await checkLayout(dialog, mobile);
}

export async function checkLayout(dialog: Locator, mobile: boolean) {
  expect(
    await dialog.evaluate((el) => {
      const region = el.querySelector('[role=region]')!;
      const bounds = el.getBoundingClientRect();
      return {
        overflow: [el, region, ...el.querySelectorAll('article,footer,header')].some(
          (node) => node.scrollWidth > node.clientWidth + 1,
        ),
        fits:
          bounds.left >= -1 &&
          bounds.right <= innerWidth + 1 &&
          bounds.top >= -1 &&
          bounds.bottom <= innerHeight + 1,
        gutter: parseFloat(getComputedStyle(region).paddingInlineEnd),
      };
    }),
  ).toEqual({ overflow: false, fits: true, gutter: mobile ? 20 : 24 });
}

export async function checkPoster(
  page: Page,
  trigger: Locator,
  mobile: boolean,
  info: TestInfo,
  empty = false,
) {
  const press = (item: Locator) => (mobile ? item.tap() : item.click());
  const poster = page.getByRole('dialog', { name: '分享年度海报', exact: true });
  const action = (name: string) => poster.getByRole('button', { name, exact: true });
  const image = poster.getByRole('img');
  const region = poster.getByRole('region', { name: '海报预览' });
  const toggle = poster.getByRole('switch', { name: '展示口头禅' });
  const copy = action('复制图片');
  const save = action('保存图片');
  await page.evaluate((empty) => {
    let denyCopy = !empty;
    if (!empty) {
      const original = HTMLCanvasElement.prototype.toBlob;
      HTMLCanvasElement.prototype.toBlob = function (callback, ...args) {
        if (this.width !== 1080 || this.height !== 1620)
          return original.call(this, callback, ...args);
        HTMLCanvasElement.prototype.toBlob = original;
        document.body.dataset.drawing = 'true';
        document.addEventListener('fail-poster', () => callback(null), { once: true });
      };
    }
    Object.defineProperties(navigator, {
      canShare: {
        configurable: true,
        value: (data: ShareData) => !empty && data.files?.[0]?.type === 'image/png',
      },
      share: {
        configurable: true,
        value: async (data: ShareData) => {
          const file = data.files?.[0];
          document.body.dataset.shared = file?.name;
          throw new DOMException('Unavailable', 'NotAllowedError');
        },
      },
      clipboard: {
        configurable: true,
        value: {
          write: async (items: ClipboardItem[]) => {
            if (denyCopy) {
              denyCopy = false;
              await new Promise<void>((resolve) =>
                document.addEventListener('deny-copy', () => resolve(), { once: true }),
              );
              throw new DOMException('Denied', 'NotAllowedError');
            }
            const blob = await items[0]!.getType('image/png');
            const preview = document.querySelector<HTMLImageElement>(
              'img[src^="blob:"][alt*="年度海报"]',
            )!;
            const expected = await (await fetch(preview.src)).arrayBuffer();
            const bytes = new Uint8Array(await blob.arrayBuffer());
            const original = new Uint8Array(expected);
            if (bytes.length !== original.length || bytes.some((v, i) => v !== original[i]))
              throw new Error('Clipboard image differs from the preview');
            document.body.dataset.copied = blob.type;
          },
        },
      },
    });
  }, empty);
  await expect(trigger).toBeVisible();
  expect((await trigger.boundingBox())!.height).toBe(mobile ? 44 : 32);
  await press(trigger);
  if (!empty) {
    await expect(poster.getByRole('status')).toContainText('正在生成海报');
    await expect(page.locator('body')).toHaveAttribute('data-drawing', 'true', { timeout: 20000 });
    await checkLayout(poster, mobile);
    await page.evaluate(() => document.dispatchEvent(new Event('fail-poster')));
    await expect(poster.getByRole('alert')).toContainText('生成失败');
    await checkLayout(poster, mobile);
    await press(action('重新生成'));
  }
  await expect(image).toBeVisible();
  expect(
    await image.evaluate((img: HTMLImageElement) => [img.naturalWidth, img.naturalHeight]),
  ).toEqual([1080, 1620]);
  await expect(image).not.toHaveAttribute(
    'alt',
    /合成短句|纸船|小帆|12\.30|橘子海|小海螺|晚风|橘子汽水/,
  );
  await expect(image).toHaveAttribute('alt', empty ? /听海旅人/ : /气氛组组长/);
  await expect(image).not.toHaveAttribute(
    'alt',
    /旁白|树荫|橘灯|山茶|晨星|睡不着的鲸|糖罐|04:57:16/,
  );
  await expect(image).toHaveAttribute('alt', /2023\.03\.15 上岛摸鱼/);
  await expect(image).not.toHaveAttribute('alt', /09:08:07|02:40:31/);
  if (empty) await expect(image).not.toHaveAttribute('alt', /还在冒泡/);
  else await expect(image).toHaveAttribute('alt', /02:40 还在冒泡/);
  await checkLayout(poster, mobile);
  await expect(copy).toBeEnabled();
  expect((await copy.boundingBox())!.height).toBe(mobile ? 44 : 32);
  if (process.env.ANNUAL_CAPTURE)
    await poster.screenshot({
      path: info.outputPath(empty ? 'empty.png' : 'poster.png'),
      animations: 'disabled',
    });
  if (empty) {
    await expect(toggle).toHaveCount(0);
    await expect(image).toHaveAttribute('alt', /静静听海/);
    await expect(action('分享海报')).toHaveCount(0);
    await press(copy);
    await expect(poster.getByRole('status')).toContainText('图片已复制');
    await expect(page.locator('body')).toHaveAttribute('data-copied', 'image/png');
    const original = page.viewportSize()!;
    await page.setViewportSize({ ...original, height: mobile ? 515 : 465 });
    await expect
      .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
      .toBeGreaterThan(0);
    await region.focus();
    const track = poster.locator('[data-orientation=vertical]');
    if (mobile) await expect(track).toBeHidden();
    else await expect(track).toHaveCSS('opacity', '1');
    await scrollRegion(page, region, mobile);
    await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await page.keyboard.press('End');
    await expect
      .poll(() =>
        region.evaluate((el) => Math.abs(el.scrollHeight - el.scrollTop - el.clientHeight)),
      )
      .toBeLessThan(2);
    await checkLayout(poster, mobile);
    await press(action('关闭海报'));
    await page.setViewportSize(original);
  } else {
    await expect(action('分享海报')).toBeEnabled();
    expect((await copy.boundingBox())!.y).toBe((await save.boundingBox())!.y);
    if (mobile) await copy.tap();
    else {
      await copy.hover();
      await copy.focus();
      await copy.press('Enter');
    }
    await expect(poster.getByRole('status')).toContainText('复制中');
    await expect(save).toBeDisabled();
    await expect(action('分享海报')).toBeDisabled();
    await page.evaluate(() => document.dispatchEvent(new Event('deny-copy')));
    await expect(poster.getByRole('alert')).toContainText('复制失败');
    await expect(save).toBeEnabled();
    await checkLayout(poster, mobile);
    await press(copy);
    await expect(poster.getByRole('status')).toContainText('图片已复制到剪贴板');
    await expect(toggle).not.toBeChecked();
    await expect(image).toHaveAttribute('alt', /12,680/);
    const plain = await image.getAttribute('src');
    await press(toggle);
    await expect(toggle).toBeChecked();
    await expect(image).toHaveAttribute('alt', /合成短句/);
    await expect(poster.getByRole('status')).toHaveCount(0);
    await press(copy);
    await expect(poster.getByRole('status')).toContainText('图片已复制到剪贴板');
    await checkLayout(poster, mobile);
    const url = await image.getAttribute('src');
    expect(url).not.toEqual(plain);
    await page.evaluate(async () => {
      const path = '/src/features/appearance/index.ts';
      const { useAppearanceStore } = await import(path);
      const store = useAppearanceStore.getState();
      store.setSkinId(store.skinId === 'wechat' ? 'wps' : 'wechat');
      store.setColorMode(store.colorMode === 'dark' ? 'light' : 'dark');
      await new Promise((resolve) => requestAnimationFrame(resolve));
      store.setSkinId(store.skinId);
      store.setColorMode(store.colorMode);
    });
    await expect(toggle).toBeChecked();
    await expect(image).toHaveAttribute('src', url!);
    await expect(save).toBeEnabled();
    expect((await save.boundingBox())!.height).toBe(mobile ? 44 : 32);
    if (!mobile) {
      await save.hover();
      await action('分享海报').focus();
      await page.keyboard.press('Tab');
      await expect(save).toBeFocused();
      await expect(save).toHaveCSS('outline-style', 'solid');
      expect(
        await save.evaluate((el) => parseFloat(getComputedStyle(el).outlineWidth)),
      ).toBeGreaterThanOrEqual(2);
    }
    const downloaded = page.waitForEvent('download');
    await press(save);
    const file = await downloaded;
    expect(file.suggestedFilename()).toBe('摸鱼岛-2026-年终总结.png');
    const bytes = await readFile(await file.path());
    expect(bytes.readUInt32BE(0)).toBe(0x89504e47);
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1080, 1620]);
    if (process.env.ANNUAL_CAPTURE) await file.saveAs(info.outputPath('shared.png'));
    await press(action('分享海报'));
    await expect(page.locator('body')).toHaveAttribute('data-shared', file.suggestedFilename());
    await expect(poster.getByRole('alert')).toContainText('保存图片');
    await expect(save).toBeEnabled();
    await checkLayout(poster, mobile);
    await page.keyboard.press('Escape');
  }
  await expect(poster).toHaveCount(0);
  await expect(trigger).toBeFocused();
}
