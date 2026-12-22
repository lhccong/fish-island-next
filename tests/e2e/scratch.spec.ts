import { test, expect as baseExpect, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';

import { scratchFixture } from './scratch-fixture';
const expect = baseExpect.configure({ timeout: 14000 });
const key = 'fish-island:scratch:foil:synthetic-user';
const saved = (page: Page) =>
  page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), key);
async function stroke(page: Page, target: Locator, mobile: boolean, vertical = false, level = 0.5) {
  await target.scrollIntoViewIfNeeded();
  const box = (await target.boundingBox())!;
  const points = [0.08, 0.28, 0.5, 0.72, 0.92].map((t) => ({
    x: box.x + box.width * (vertical ? 0.5 : t),
    y: box.y + box.height * (vertical ? 1 - t : level),
  }));
  if (mobile) {
    const client = await page.context().newCDPSession(page);
    for (const [index, point] of points.entries())
      await client.send('Input.dispatchTouchEvent', {
        type: index ? 'touchMove' : 'touchStart',
        touchPoints: [point],
      });
    // 让 Chromium 将随后的轻触识别为独立手势。
    await page.waitForTimeout(140);
    await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await client.detach();
  } else {
    await page.mouse.move(points[0]!.x, points[0]!.y);
    if (vertical) await page.mouse.wheel(0, 600);
    else {
      await page.mouse.down();
      for (const point of points) await page.mouse.move(point.x, point.y);
      await page.mouse.up();
    }
  }
}
test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 出票、刮奖、续玩与结算', async ({ page }, info) => {
      const width =
        info.project.name === 'mobile-375' ? 375 : info.project.name === 'mobile-390' ? 390 : 1440;
      test.skip(info.project.name === 'mobile-chromium');
      test.setTimeout(90000);
      page.setDefaultTimeout(30000);
      const mobile = width < 760;
      const activate = async (control: Locator) =>
        mobile ? control.tap() : control.press('Enter');
      const button = (name: string) => page.getByRole('button', { name, exact: true });
      const game = page.getByRole('region', { name: '摸鱼刮刮乐', exact: true });
      const field = game.getByRole('group', { name: '刮奖区' });
      const launcher = button('独立窗口打开摸鱼刮刮乐');
      const snap = async (name: string) => {
        if (skin.id === 'moyu-island' || skin.id === 'whale-bay')
          await page.screenshot({ animations: 'disabled', path: info.outputPath(name + '.png') });
      };
      const fits = async () => {
        expect(
          await game.evaluate((el) =>
            [el, ...el.querySelectorAll('article, button, aside, footer, [role=group]')].filter(
              (n) => n.scrollWidth > n.clientWidth + 1,
            ),
          ),
        ).toHaveLength(0);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      };
      await page.setViewportSize({ width, height: mobile ? 812 : 900 });
      await page.addInitScript(
        ({ id, mode, key }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          if (localStorage.getItem(key) === null) localStorage.setItem(key, 'invalid');
          localStorage.setItem('fish-island:scratch:v1', '{"balance":999999}');
          for (const base of [location.origin, 'https://api.yucoder.cn'])
            sessionStorage.setItem(
              'fish-island-next.session:' + encodeURIComponent(base),
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
            );
        },
        { id: skin.id, mode, key },
      );
      await page.route('https://**/*', (route) => route.abort());
      const server = await scratchFixture(page);
      const hold = Promise.withResolvers<void>();
      await page.route(
        /\/ScratchPage(?:\.tsx|-[\w-]+\.js)/,
        async (route) => {
          await hold.promise;
          await route.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games', { waitUntil: 'domcontentloaded' });
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const card = button('打开摸鱼刮刮乐');
      await card.scrollIntoViewIfNeeded();
      await snap('catalog');
      await activate(launcher);
      await expect(page.getByRole('alert').filter({ hasText: '奖票服务暂不可用' })).toBeVisible();
      await activate(button('刷新奖票'));
      await expect(game.getByText('2,000', { exact: true })).toBeVisible();
      await expect(game.getByText('刮完第一张就会有记录')).toBeVisible();
      await fits();
      await activate(button('游戏音效'));
      await expect(button('游戏音效')).toHaveAttribute('aria-pressed', 'true');
      const rules = button('玩法说明');
      const area = page.getByRole('region', { name: '玩法说明' });
      async function checkRules(content: string) {
        await expect(area).toBeVisible();
        await expect(area).toContainText(content);
        await expect(area).toContainText('奖励可能低于票价');
        await expect(area.getByRole('table')).toHaveCount(0);
        await expect(area).not.toContainText(/概率|中奖率|返奖率|720,000|3,600,000/);
        expect(await area.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      }
      await activate(rules);
      await checkRules('三个相同图案');
      await activate(button('关闭玩法'));
      await activate(button('免费领一张'));
      await expect(button('一键刮开')).toBeVisible();
      await expect(game.getByRole('alert')).toHaveCount(0);
      await expect(game.getByRole('button', { name: /摸鱼暴富/ })).toBeDisabled();
      await snap('window');
      await stroke(page, field.locator('canvas').first(), mobile);
      const first = await saved(page);
      expect(first.marks[0].length).toBeGreaterThan(0);
      const picker = page.getByRole('combobox', { name: '刮奖工具' });
      const toolList = page.getByRole('listbox', { name: '刮奖工具' });
      const tools = ['一元硬币', '小鱼干', '鼠标指甲', '老板的工牌', '传说中的金铲铲'];
      const cursors = ['yuan', 'fish', 'nail', 'badge', 'shovel'];
      const chooseTool = async (i: number) => {
        await activate(picker);
        const option = toolList.getByRole('option', { name: tools[i]!, exact: true });
        if (mobile) await option.tap();
        else {
          await expect(toolList.getByRole('option', { selected: true })).toBeFocused();
          await page.keyboard.press('Home');
          await expect(toolList.getByRole('option').first()).toBeFocused();
          for (let n = 0; n < i; n++) {
            await page.keyboard.press('ArrowDown');
            await expect(toolList.getByRole('option').nth(n + 1)).toBeFocused();
          }
          await option.press('Enter');
        }
        await expect(picker).toHaveAttribute('title', '刮奖工具：' + tools[i]);
        await expect(field).toHaveCSS('cursor', new RegExp(cursors[i] + '\\.svg'));
      };
      const reads = server.reads;
      await expect(picker).toHaveAttribute('title', '刮奖工具：一元硬币');
      await activate(picker);
      await expect(toolList.getByRole('option')).toHaveText(tools);
      await expect(toolList.getByRole('option', { selected: true })).toHaveText('一元硬币');
      await expect(toolList).toBeInViewport({ ratio: 0.99 });
      await expect
        .poll(() =>
          toolList
            .locator('img')
            .evaluateAll((imgs) => imgs.every((img) => (img as HTMLImageElement).naturalWidth > 0)),
        )
        .toBe(true);
      await snap('tools');
      await page.keyboard.press('Escape');
      await expect(picker).toBeFocused();
      if (skin.id === 'moyu-island') {
        for (const i of [1, 2, 3]) {
          await chooseTool(i);
          await stroke(page, field.locator('canvas').nth(i), mobile);
          expect((await saved(page)).marks[i].length).toBeGreaterThan(0);
        }
      }
      await chooseTool(4);
      const half = await saved(page);
      expect(half.marks[0]).toEqual(first.marks[0]);
      expect(half.id).toBe(first.id);
      expect(server.reads).toBe(reads);
      expect(server.writes).toBe(1);
      await fits();
      await activate(button('收起游戏窗口'));
      await expect(field).toBeHidden();
      await activate(button('继续摸鱼刮刮乐'));
      await expect(field).toBeVisible();
      expect(await saved(page)).toEqual(half);
      await activate(button('关闭游戏窗口'));
      if (!mobile) await expect(launcher).toBeFocused();
      await activate(card);
      try {
        await expect(
          page.locator('[data-loading-indicator]').filter({ hasText: '正在打开摸鱼刮刮乐' }),
        ).toBeVisible();
      } finally {
        hold.resolve();
      }
      await expect(field).toBeVisible();
      await fits();
      await snap('page');
      if (!mobile && skin.id === 'moyu-island' && mode === 'light') {
        const reads = server.reads;
        await button('切换主题').click();
        const picker = page.getByRole('dialog', { name: '主题模式' });
        await picker.getByRole('button', { name: 'WPS 表格' }).click();
        await picker.getByRole('button', { name: '暗夜模式' }).click();
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
        await expect(page.locator('html')).toHaveAttribute('data-skin', 'wps');
        await picker.getByRole('button', { name: '关闭', exact: true }).click();
        await expect(field).toBeVisible();
        expect(server.reads).toBe(reads);
        expect(await saved(page)).toEqual(half);
      }
      await page.reload({ waitUntil: 'domcontentloaded' });
      await expect(field).toBeVisible();
      expect(await saved(page)).toEqual(half);
      await expect(picker).toHaveAttribute('title', '刮奖工具：传说中的金铲铲');
      await fits();
      if (skin.id === 'moyu-island') {
        await stroke(page, field.locator('canvas').nth(4), mobile);
        expect((await saved(page)).marks[4].length).toBeGreaterThan(0);
        await chooseTool(0);
        for (const i of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
          if ((await field.getAttribute('data-active')) !== 'true') break;
          const tile = field.locator('canvas').nth(i);
          await stroke(page, tile, mobile);
          if (
            (await field.getAttribute('data-active')) === 'true' &&
            (await saved(page))?.marks[i] !== '*' &&
            (await tile.count())
          ) {
            await stroke(page, tile, mobile, false, 0.25);
          }
        }
      } else await activate(button('一键刮开'));
      await expect(game.getByRole('listitem')).toHaveCount(1);
      expect(server.balance).toBe(2000 + server.ticket!.reward);
      await expect(
        game.getByText(server.balance.toLocaleString('en-US'), { exact: true }),
      ).toBeVisible();
      await snap('result');
      for (const [name, cost, max] of [
        ['摸鱼暴富', 50, 2888],
        ['一夜暴富', 200, 6666],
      ] as const) {
        await activate(game.getByRole('button', { name: new RegExp(name) }));
        await expect(game.getByText(String(max), { exact: true })).toBeVisible();
        await fits();
        if (!mobile) await rules.hover();
        await activate(rules);
        await checkRules(cost === 50 ? '幸运号码' : '财神鱼');
        if (name === '一夜暴富') {
          await snap('rules');
          await page.setViewportSize({ width, height: 200 });
          const track = area.locator('..').locator('[data-orientation="vertical"]');
          if (!mobile) await area.hover();
          await expect(track).toHaveCSS(mobile ? 'visibility' : 'opacity', mobile ? 'hidden' : '1');
          await stroke(page, area, mobile, true);
          await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
          await area.press('End');
          await expect(area.getByText(/奖励可能低于票价/)).toBeInViewport();
          await expect(button('关闭玩法')).toBeInViewport();
          await page.setViewportSize({ width, height: mobile ? 812 : 900 });
        }
        await page.keyboard.press('Escape');
        await expect(area).toBeHidden();
        await expect(rules).toBeFocused();
        const before = server.balance;
        const buy = button('买一张 · ' + cost + ' 分');
        expect((await buy.boundingBox())!.height).toBeGreaterThanOrEqual(mobile ? 44 : 32);
        await activate(buy);
        if (cost === 50) {
          await expect(game.getByRole('alert')).toContainText('刷新奖票');
          await activate(button('刷新奖票'));
        }
        await expect(field.locator('canvas')).toHaveCount(11);
        await expect(button('一键刮开')).toBeVisible();
        expect(server.balance).toBe(before - cost);
        await snap(name);
        if (cost === 200) {
          await game.getByText('对中号码或刮出特殊符号即可中奖').dragTo(field);
          expect(await page.evaluate(() => window.getSelection()?.toString())).toBe('');
          await stroke(page, field.locator('canvas').first(), mobile);
          expect((await saved(page)).marks[0].length).toBeGreaterThan(0);
        }
        await activate(button('一键刮开'));
        if (cost === 200) {
          await expect(game.getByRole('alert')).toContainText('刷新奖票');
          await activate(button('刷新奖票'));
        }
        await expect(game.getByRole('listitem')).toHaveCount(cost === 50 ? 2 : 3);
        await fits();
      }
      await activate(launcher);
      await expect(page.getByRole('dialog', { name: '摸鱼刮刮乐' })).toBeVisible();
      await expect(game.getByRole('listitem')).toHaveCount(3);
      expect(server.writes).toBe(6);
      await activate(button('关闭游戏窗口'));
      await activate(page.getByRole('link', { name: '返回游戏' }));
      await expect(card).toBeVisible();
      await expect(page.getByRole('button', { name: /摸鱼刮刮乐 再玩一次/ })).toBeVisible();
    });
  }
