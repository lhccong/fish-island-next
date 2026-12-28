import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { button, fit } from './town-layout';
import { swipe } from './merge-2048-motion';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 小镇玩法指引', async ({ page }, info) => {
      test.setTimeout(60000);
      page.setDefaultTimeout(16000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (l: Locator) => (mobile ? l.tap() : l.click());
      const act = (name: string) => tap(button(page, name));
      const key = 'fish-island:town:v2:guest';
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skin: skin.id, mode },
      );
      await page.route('https://**/*', (r) => r.abort());
      await page.route('**/api/**', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        '**/assets/town/trees.png',
        async (r) => {
          await gate.promise;
          await r.abort();
        },
        { times: 1 },
      );
      const help = button(page, '玩法指引');
      const dialog = page.getByRole('dialog', { name: '小镇玩法指引' });
      const close = dialog.getByRole('button', { name: '关闭玩法指引' });
      const chapter = (name: string) => dialog.getByRole('button', { name, exact: true });
      const body = dialog.getByRole('region');
      await page.goto('/game/town', { waitUntil: 'commit' });
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible({ timeout: 15000 });
        await expect(help).toHaveCount(0);
        await fit(page);
      } finally {
        gate.resolve();
      }
      await expect(page.getByText(/小镇加载失败/)).toBeVisible();
      await expect(help).toHaveCount(0);
      await fit(page);
      await act('重新读取');
      await expect(page.getByText('铺位 0 / 2')).toBeVisible({ timeout: 15000 });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await fit(page);
      const save = () => page.evaluate((k) => localStorage.getItem(k), key);
      const before = await save();
      for (const prop of ['width', 'height']) await expect(help).toHaveCSS(prop, '44px');
      if (!mobile) await help.hover();
      await help.focus();
      await expect(help).toBeFocused();
      if (mobile) await help.tap();
      else await page.keyboard.press('Enter');
      await expect(chapter('入门')).toBeFocused();
      await expect(dialog.getByText('先开一家店，让居民帮你扩建')).toBeVisible();
      for (const name of ['入门', '建造', '日常', '群岛', '经营']) {
        const item = chapter(name);
        if (!mobile) await item.hover();
        await tap(item);
        await expect(item).toHaveAttribute('aria-pressed', 'true');
        await expect(body).toHaveAccessibleName(name + '玩法');
        await expect(body.locator('li').first()).toBeInViewport();
        expect(await body.evaluate((el) => el.scrollTop)).toBe(0);
        expect(
          await dialog.evaluate((el) => {
            const box = el.getBoundingClientRect();
            return (
              box.left >= 0 &&
              box.right <= innerWidth &&
              box.top >= 0 &&
              box.bottom <= innerHeight &&
              [
                el,
                ...el.querySelectorAll('article,header,li,[role=group],[role=region],button'),
              ].every((node) => node.scrollWidth <= node.clientWidth + 1)
            );
          }),
        ).toBe(true);
        expect(
          await body.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
        ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      }
      const view = page.viewportSize()!;
      await page.setViewportSize({ ...view, height: 485 });
      await expect
        .poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeGreaterThan(200);
      const track = body.locator('..').locator('[data-orientation=vertical]');
      const box = (await body.boundingBox())!;
      const x = box.x + box.width / 2,
        y = box.y + box.height * 0.75;
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, x, y, 0, -105);
      } else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, 160);
        await expect(track).toHaveCSS('opacity', '1');
        const rail = (await track.boundingBox())!;
        const text = (await body.locator('li').first().boundingBox())!;
        expect(rail.x - text.x - text.width).toBeGreaterThanOrEqual(15);
      }
      await expect.poll(() => body.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await expect(close).toBeInViewport();
      // Let the touch fling finish before testing keyboard scrolling on the same viewport.
      await body.evaluate(
        (el) =>
          new Promise<void>((resolve) => {
            const done = () => {
              el.removeEventListener('scroll', reset);
              resolve();
            };
            let timer = window.setTimeout(done, 150);
            function reset() {
              window.clearTimeout(timer);
              timer = window.setTimeout(done, 150);
            }
            el.addEventListener('scroll', reset);
          }),
      );
      await body.focus();
      await page.keyboard.press('End');
      await expect
        .poll(() => body.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
        .toBeLessThan(2);
      await expect(body.locator('li').last().locator('p')).toBeInViewport();
      await page.keyboard.press('Home');
      await expect(body.locator('header')).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(help).toBeFocused();
      await page.setViewportSize(view);
      await act('群岛');
      await tap(help);
      await expect(chapter('群岛')).toHaveAttribute('aria-pressed', 'true');
      await expect(body.getByText(/三岛联运为什么/)).toBeVisible();
      await expect(close).toHaveCSS('width', '44px');
      await expect(close).toHaveCSS('height', '44px');
      if (mobile) await close.tap({ position: { x: 5, y: 39 } });
      else await close.click({ position: { x: 5, y: 39 } });
      await expect(help).toBeFocused();
      await expect(button(page, '群岛')).toHaveAttribute('aria-pressed', 'true');
      await act('经营');
      await tap(help);
      await expect(chapter('经营')).toBeFocused();
      await tap(close);
      await act('建造');
      await act('海盐咖啡');
      await tap(help);
      await tap(chapter('日常'));
      await tap(close);
      await expect(button(page, '建造 120')).toBeDisabled();
      await act('取消');
      expect(await save()).toBe(before);
      await act('独立窗口打开摸鱼小镇');
      await tap(help);
      await tap(chapter('群岛'));
      await expect(body.getByText('缺木材，先去青松岛')).toBeVisible();
      await tap(close);
      await expect(help).toBeFocused();
      await fit(page);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await tap(help);
      await tap(close);
      await act('关闭游戏窗口');
      expect(await save()).toBe(before);
    });
  }
