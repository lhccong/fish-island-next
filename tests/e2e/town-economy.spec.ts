import { test, expect, type Locator } from '@playwright/test';
import { startTown, type Town } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';
import { button, fit } from './town-layout';

test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 铺位解锁、收支与长期建设', async ({ page }, info) => {
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (l: Locator) => (mobile ? l.tap() : l.click());
      const act = (name: string) => tap(button(page, name));
      const key = 'fish-island:town:v2:guest';
      const saved = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)!) as Town, key);
      const now = Date.now();
      await page.clock.setFixedTime(now);
      await page.addInitScript(
        ({ key, id, mode, initial }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
          if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(initial));
        },
        { key, id: skin.id, mode, initial: { ...startTown(now), coins: 20000 } },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      await page.route('https://oss.yucoder.cn/moyu/pet/luobo.webp', (route) =>
        route.fulfill({ path: 'tests/fixtures/pet/luobo.webp' }),
      );
      await page.goto('/game/town');
      const area = page.getByRole('region', { name: '账本明细' });
      const ledger = button(page, '账本');
      await act('账本');
      await expect(area.getByText(/暂无流水/)).toBeVisible();
      await expect(button(page, '升级码头 6,000')).toBeDisabled();
      await page.keyboard.press('Escape');
      await expect(ledger).toBeFocused();
      const map = page.getByRole('group', { name: '小镇地图' });
      const build = async (name: string, cost: number, dx: number) => {
        await act(name);
        await map.scrollIntoViewIfNeeded();
        const box = (await map.boundingBox())!;
        const x = box.x + box.width / 2 + dx * Number(await map.getAttribute('data-zoom'));
        const y = box.y + box.height / 2;
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await act('建造 ' + cost);
      };
      await build('风车农场', 100, -96);
      await act('建造');
      await expect(button(page, '风车农场')).toBeDisabled();
      await build('面包工坊', 140, 0);
      await act('建造');
      await expect(button(page, '海盐咖啡')).toBeDisabled();
      await expect(page.getByText('铺位 2 / 2')).toBeVisible();
      await fit(page);
      await act('去升级');
      await act('升级 220');
      await expect(page.getByText(/已解锁 3 个铺位/)).toBeVisible();
      await act('建造');
      await expect(button(page, '风车农场')).toBeEnabled();
      await expect(button(page, '面包工坊')).toBeDisabled();
      await build('海盐咖啡', 520, 96);
      await act('宠物');
      await expect(page.getByRole('img', { name: '萝卜' })).toHaveAttribute('data-layout', 'sheet');
      await act('培养萝卜');
      await expect(page.getByText('萝卜 Lv.2')).toBeVisible();
      await act('账本');
      await expect(area.getByText('培养萝卜')).toBeVisible();
      const first = button(page, '扩容 2 小时 · 2,400');
      const last = button(page, '升级码头 6,000');
      for (const item of [first, last]) {
        await item.focus();
        await expect(item).toBeFocused();
        await expect(item).toBeInViewport();
        await expect(item).toHaveCSS('height', mobile ? '44px' : '32px');
        if (!mobile) await item.hover();
      }
      await act('扩容 2 小时 · 2,400');
      await act('升级码头 6,000');
      await expect(area.getByText('码头 Lv.1')).toBeVisible();
      await expect(area.getByText('金库 · 8 小时')).toBeVisible();
      expect((await saved()).coins).toBe(10220);
      const view = page.viewportSize()!;
      await page.setViewportSize({ ...view, height: 420 });
      await expect
        .poll(() => area.evaluate((e) => e.scrollHeight - e.clientHeight))
        .toBeGreaterThan(0);
      expect(await area.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
      expect(
        await area.evaluate((e) => parseFloat(getComputedStyle(e).paddingInlineEnd)),
      ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
      const track = area.locator('..').locator('[data-orientation="vertical"]');
      await area.focus();
      await page.keyboard.press('Home');
      await expect.poll(() => area.evaluate((e) => e.scrollTop)).toBe(0);
      const b = (await area.boundingBox())!;
      const x = b.x + b.width / 2,
        y = b.y + b.height * 0.8;
      if (mobile) {
        await expect(track).toHaveCSS('visibility', 'hidden');
        await swipe(page, x, y, 0, -90);
      } else {
        await page.mouse.move(x, y);
        await expect(track).toHaveCSS('opacity', '1');
        await page.mouse.wheel(0, 100);
      }
      await expect.poll(() => area.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
      await area.focus();
      await page.keyboard.press('End');
      await expect(area.getByText('建造风车农场', { exact: false }).last()).toBeInViewport();
      await act('关闭账本');
      await page.setViewportSize(view);
      await page.reload();
      await expect(page.getByText('铺位 3 / 3')).toBeVisible();
      await fit(page);
      await page.clock.setFixedTime(now + 9 * 3600000);
      await expect(page.getByText('金库已满')).toBeVisible();
      await tap(page.getByRole('button', { name: /^收取 / }));
      await expect(page.getByText('净赚 39 / 分钟')).toBeVisible();
      expect((await saved()).coins).toBe(10220 + 39 * 480);
      await act('独立窗口打开摸鱼小镇');
      await act('账本');
      await expect(area.getByText('码头 Lv.1')).toBeVisible();
      await act('关闭账本');
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(page.getByText('铺位 3 / 3')).toBeVisible();
      await act('关闭游戏窗口');
    });
  }
