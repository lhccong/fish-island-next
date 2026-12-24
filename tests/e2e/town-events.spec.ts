import { test, expect, type Locator } from '@playwright/test';
import { startTown, type Town } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 镇闻决策、回信和项目分红', async ({ page }, info) => {
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      const key = 'fish-island:town:v2:guest';
      const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as Town, key);
      const day = 86400000,
        now = Date.UTC(2026, 11, 1);
      await page.clock.setFixedTime(now);
      await page.addInitScript(
        ({ key, id, mode, initial }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial));
        },
        { key, id: skin.id, mode, initial: { ...startTown(now), story: undefined } },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      await page.route('https://oss.yucoder.cn/moyu/pet/luobo.webp', (r) =>
        r.fulfill({ path: 'tests/fixtures/pet/luobo.webp' }),
      );
      await page.goto('/game/town');
      await act('镇闻');
      const area = page.getByRole('region', { name: '镇闻内容' });
      await expect(area.getByText(/建好第一栋建筑/)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(button(page, '镇闻')).toBeFocused();
      await act('风车农场');
      await tap(page.getByRole('group', { name: '小镇地图' }));
      await act('建造 100');
      await fit(page);
      await act('镇闻，有新事件');
      const first = button(page, '招募他进入研究院'),
        last = button(page, '请他喝杯咖啡，送他离开');
      await expect(area.getByText('失业的程序员')).toBeVisible();
      for (const item of [first, last]) {
        await item.focus();
        await expect(item).toBeFocused();
        await expect(item).toBeInViewport();
        await expect(item).toHaveCSS('height', mobile ? '44px' : '32px');
        if (!mobile) await item.hover();
      }
      const view = page.viewportSize()!;
      await page.setViewportSize({ ...view, height: 420 });
      await expect
        .poll(() => area.evaluate((el) => el.scrollHeight - el.clientHeight))
        .toBeGreaterThan(0);
      expect(await area.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(1);
      expect(
        await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      const track = area.locator('..').locator('[data-orientation="vertical"]');
      await area.focus();
      await page.keyboard.press('Home');
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBe(0);
      const rect = (await area.boundingBox())!;
      const x = rect.x + rect.width / 2,
        y = rect.y + rect.height * 0.8;
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, x, y, 0, -95);
      } else {
        await page.mouse.move(x, y);
        await expect(track).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 110);
      }
      await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await area.focus();
      await page.keyboard.press('End');
      await expect(last).toBeInViewport();
      await page.setViewportSize(view);
      await act('资助他创办科技公司');
      await expect(area.getByText('等候回信')).toBeVisible();
      await expect(area.getByText('2026.12.08')).toBeVisible();
      expect((await saved()).coins).toBe(120);
      await act('关闭镇闻');
      await page.reload();
      await act('镇闻');
      await expect(area.getByText(/今日已处理/)).toBeVisible();
      await act('关闭镇闻');
      async function next(n: number) {
        await page.clock.setFixedTime(now + day * n);
        await page.reload();
        await act('镇闻，有新事件');
      }
      await next(7);
      await expect(button(page, '续投两周机房费')).toBeDisabled();
      await act('关闭镇闻');
      await tap(page.getByRole('button', { name: /^收取 / }));
      await act('镇闻，有新事件');
      await act('续投两周机房费');
      await expect(area.getByText('2026.12.22')).toBeVisible();
      await act('关闭镇闻');
      await next(25);
      await act('为潮汐网络揭牌');
      await expect(area.getByText('常驻项目')).toBeVisible();
      await expect(area.getByText('小镇往事')).toBeVisible();
      expect((await saved()).story.projects).toEqual(['company']);
      await act('关闭镇闻');
      await fit(page);
      await act('独立窗口打开摸鱼小镇');
      await act('镇闻');
      await expect(area.getByText(/第一家互联网公司开业/)).toBeVisible();
      await act('关闭镇闻');
      await act('账本');
      await expect(page.getByText('镇闻项目')).toBeVisible();
      await act('关闭账本');
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await act('关闭游戏窗口');
    });
  }
