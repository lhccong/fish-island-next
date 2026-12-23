import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

const game = '每日摸鱼运势';
const key = 'fish-island:fortune';
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
const gameRegion = (page: Page) => page.getByRole('region', { name: game, exact: true });
async function checkFit(page: Page) {
  expect(
    await gameRegion(page).evaluate(
      (root) =>
        document.documentElement.scrollWidth <= innerWidth &&
        [root, ...root.querySelectorAll('h2, h3, p, dd, button')].every(
          (node) =>
            node.scrollWidth <= node.clientWidth + 1 &&
            node.getBoundingClientRect().right <= innerWidth,
        ),
    ),
  ).toBe(true);
}

async function checkScroll(page: Page, width: number, height: number) {
  const region = page.getByRole('region', { name: game + '内容' });
  await page.setViewportSize({ width, height: 330 });
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  const bar = region.locator('..').locator('[data-orientation="vertical"]');
  const box = (await region.boundingBox())!;
  const x = box.x + box.width - 14;
  const y = box.y + box.height * 0.8;
  const mobile = width <= 760;
  expect(
    await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  if (mobile) {
    await expect(bar).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -115);
  } else {
    await page.mouse.move(x, y);
    await expect(bar).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 115);
  }
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = button(page, '重试');
  await last.focus();
  await expect(last).toBeInViewport();
  const first = gameRegion(page).getByRole('heading', { level: 2 });
  await first.focus();
  await expect(first).toBeInViewport();
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
  await page.setViewportSize({ width, height });
}

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390])
      test.describe(`${skin.id} ${mode} ${width}`, () => {
        const mobile = width <= 760;
        const height = mobile ? 812 : 900;
        test.use({ hasTouch: mobile, viewport: { width, height } });
        test('每日运势一键生成，同日切换入口和刷新保持签文', async ({ page }, info) => {
          test.skip(
            info.project.name !== (mobile ? `mobile-${width}` : 'desktop-chromium'),
            '使用对应视口',
          );
          test.setTimeout(60000);
          const activate = (item: Locator) => (mobile ? item.tap() : item.click());
          await page.addInitScript(
            ({ skin, mode, key }) => {
              localStorage.setItem('fish-island:skin', skin);
              localStorage.setItem('fish-island:color-mode', mode);
              const set = Storage.prototype.setItem;
              let fail = true;
              Storage.prototype.setItem = function (name, value) {
                if (name === key && fail) {
                  fail = false;
                  throw new Error('storage unavailable');
                }
                set.call(this, name, value);
              };
            },
            { skin: skin.id, mode, key },
          );
          await page.route('https://**/*', (route) => route.abort());
          await page.route('**/api/**', (route) => route.abort());
          const gate = Promise.withResolvers<void>();
          await page.route(
            (url) =>
              /\/(?:src\/app\/pages\/FortunePage\.tsx|assets\/FortunePage-[\w-]+\.js)$/.test(
                url.pathname,
              ),
            async (route) => {
              await gate.promise;
              await route.continue();
            },
            { times: 1 },
          );
          await page.goto('/discover/games');
          await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
          await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
          const launch = button(page, '独立窗口打开' + game);
          const dialog = page.getByRole('dialog', { name: game });
          const reveal = button(page, '生成今日运势');
          const close = button(page, '关闭游戏窗口');
          await activate(launch);
          await expect(reveal).toBeEnabled();
          await expect(gameRegion(page).locator('input,select,textarea')).toHaveCount(0);
          await expect(gameRegion(page).getByText(/共 60 种运势/)).toBeVisible();
          expect((await reveal.boundingBox())!.height).toBe(mobile ? 44 : 32);
          await checkFit(page);
          if (!mobile) {
            await activate(button(page, '最大化游戏窗口'));
            await activate(button(page, '还原游戏窗口'));
          }
          if (mobile) await reveal.tap();
          else {
            await reveal.hover();
            await reveal.focus();
            await reveal.press('Enter');
          }
          const title = gameRegion(page).getByRole('heading', { level: 2 });
          await expect(title).toHaveText(/.+签$/);
          await expect(title).toBeFocused();
          const today = await title.innerText();
          await expect(reveal).toHaveCount(0);
          await expect(gameRegion(page).locator('dd')).toHaveCount(2);
          await expect(gameRegion(page).getByText(/共 60 签/)).toBeVisible();
          await expect(page.getByRole('alert').filter({ hasText: '未能保存到本机' })).toBeVisible();
          await checkFit(page);
          await checkScroll(page, width, height);
          await activate(button(page, '重试'));
          await expect(page.getByText(/未能保存到本机/)).toHaveCount(0);
          await expect(title).toHaveText(today);
          await activate(button(page, '收起游戏窗口'));
          await expect(dialog).toBeHidden();
          await activate(button(page, '继续' + game));
          await expect(title).toHaveText(today);
          await activate(close);
          if (!mobile) await expect(launch).toBeFocused();
          await activate(button(page, '打开' + game));
          try {
            await expect(
              page.locator('[data-loading-indicator]').filter({ hasText: '正在打开每日摸鱼运势' }),
            ).toBeVisible();
          } finally {
            gate.resolve();
          }
          await expect(title).toHaveText(today);
          await checkFit(page);
          await activate(launch);
          await expect(dialog.getByText(today, { exact: true })).toBeVisible();
          await checkFit(page);
          await page.keyboard.press('Escape');
          await expect(dialog).toBeHidden();
          await activate(button(page, '继续' + game));
          await activate(close);
          await expect(title).toHaveText(today);
          if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
            await activate(button(page, '切换主题'));
            const picker = page.getByRole('dialog', { name: '主题模式' });
            await picker.getByRole('button', { name: 'WPS 表格' }).click();
            await picker.getByRole('button', { name: '暗夜模式' }).click();
            await picker.getByRole('button', { name: '关闭', exact: true }).click();
            await expect(title).toHaveText(today);
          }
          const text = await gameRegion(page).innerText();
          await page.reload();
          await expect(title).toHaveText(today);
          expect(await gameRegion(page).innerText()).toEqual(text);
          await activate(page.getByRole('link', { name: '返回游戏' }));
          await expect(page.getByRole('button', { name: /每日摸鱼运势.*再玩一次/ })).toBeVisible();
        });
      });
