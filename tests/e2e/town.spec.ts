import { expect, test, type Page, type Locator } from '@playwright/test';
import { originalTown } from '../../src/domain/town';
import { builtinSkins } from '../../src/skins/builtin';
import { swipe } from './merge-2048-motion';

import { button, fit } from './town-layout';
async function scrollPane(page: Page, mobile: boolean) {
  const area = page.getByRole('region', { name: '摸鱼小镇内容' });
  const view = page.viewportSize()!;
  await page.setViewportSize({ ...view, height: 420 });
  await expect
    .poll(() => area.evaluate((el) => el.scrollHeight - el.clientHeight))
    .toBeGreaterThan(0);
  expect(
    await area.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd)),
  ).toBeGreaterThanOrEqual(mobile ? 20 : 24);
  const track = area.locator('..').locator('[data-orientation="vertical"]');
  const box = (await area.boundingBox())!;
  const x = box.x + box.width - 15,
    y = box.y + box.height * 0.8;
  if (mobile) {
    await expect(track).toHaveCSS('visibility', 'hidden');
    await swipe(page, x, y, 0, -90);
  } else {
    await page.mouse.move(x, y);
    await expect(track).toHaveCSS('opacity', '1');
    await page.mouse.wheel(0, 100);
  }
  await expect.poll(() => area.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const last = button(page, '面包工坊');
  await last.focus();
  await expect(last).toBeInViewport();
  const first = button(page, '修改镇名');
  await first.focus();
  await expect(first).toBeInViewport();
  await page.setViewportSize(view);
}
test.use({ serviceWorkers: 'block' });
for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(skin.id + ' ' + mode + ' 小镇经营和独立小窗', async ({ page }, info) => {
      test.skip(info.project.name === 'mobile-chromium', '单独覆盖 375 和 390');
      test.setTimeout(60000);
      const mobile = info.project.name.startsWith('mobile');
      const tap = (item: Locator) => (mobile ? item.tap() : item.click());
      const act = (name: string) => tap(button(page, name));
      const map = page.getByRole('group', { name: '小镇地图' });
      const launch = button(page, '独立窗口打开摸鱼小镇');
      const close = button(page, '关闭游戏窗口');
      const saveKey = 'fish-island:town:v2:guest';
      await page.addInitScript(
        ({ skin, mode, key, sample }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          const set = Storage.prototype.setItem;
          let fail = !localStorage.getItem(key);
          if (fail) localStorage.setItem(key, JSON.stringify(sample));
          Storage.prototype.setItem = function (name, value) {
            if (name === key && fail && JSON.parse(value).version === 1) {
              fail = false;
              throw new Error('storage');
            }
            set.call(this, name, value);
          };
        },
        { skin: skin.id, mode, key: saveKey, sample: { ...originalTown(Date.now()), coins: 2000 } },
      );
      await page.route('**/api/**', (r) => r.abort());
      await page.route('https://**/*', (r) => r.abort());
      const gate = Promise.withResolvers<void>();
      await page.route(
        '**/assets/town/trees.png',
        async (r) => {
          await gate.promise;
          await r.continue();
        },
        { times: 1 },
      );
      await page.goto('/discover/games');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(button(page, '打开摸鱼小镇').locator('[aria-hidden]').first()).toHaveCSS(
        'background-image',
        /town\/cover.png/,
      );
      await tap(launch);
      try {
        await expect(page.getByText('正在打开小镇…')).toBeVisible();
      } finally {
        gate.resolve();
      }
      await expect(map.getByRole('button', { name: /号 ·/ })).toHaveCount(9);
      await expect(button(page, '选择建造位置')).toBeAttached();
      await expect(button(page, '渔夫阿海，开始钓鱼')).toBeAttached();
      const spot = async (x: number, y: number) => {
        const box = (await map.boundingBox())!;
        const scale = Number(await map.getAttribute('data-zoom'));
        const [cx, cy] = (await map.getAttribute('data-camera'))!.split(',').map(Number);
        const xx = box.x + box.width / 2 + scale * (x - cx!),
          yy = box.y + box.height / 2 + scale * (y - cy!);
        if (mobile) await page.touchscreen.tap(xx, yy);
        else await page.mouse.click(xx, yy);
      };

      await fit(page);
      if (!mobile) {
        await act('最大化游戏窗口');
        await act('还原游戏窗口');
      }
      await scrollPane(page, mobile);
      await act('面包工坊');
      await expect(button(page, '建造 140')).toBeDisabled();
      await act('回到镇中心');
      await spot(714, 392);
      await act('收起游戏窗口');
      await act('继续摸鱼小镇');
      await expect(button(page, '建造 140')).toBeEnabled();
      await act('建造 140');
      await expect(page.getByRole('alert').filter({ hasText: '未能保存' })).toBeVisible();
      await fit(page);
      await act('重新读取');
      await act('面包工坊');
      await spot(714, 392);
      await expect(page.getByText('面包工坊 · +12 / 分钟')).toBeVisible();
      await act('建造 140');
      await expect(button(page, '2 号 · 面包工坊')).toBeVisible();
      await act('升级 220');
      await expect(page.getByText(/面包工坊限建 2 座/)).toBeVisible();
      await tap(close);
      if (!mobile) await expect(launch).toBeFocused();
      await act('打开摸鱼小镇');
      await expect(button(page, '2 号 · 面包工坊')).toBeVisible();
      await fit(page);
      await act('围栏');
      const count = (n: number) => page.getByText(new RegExp('· ' + n + ' 段$'));
      await expect(button(page, '保存围栏')).toBeDisabled();
      await expect(count(0)).toBeVisible();
      await spot(720, 480);
      await expect(page.getByText(/离建筑太近/)).toBeVisible();
      // The north fence is outside the initial camera on short desktop maps.
      if (!mobile) await act('缩小地图');
      await spot(672, 312);
      await spot(816, 312);
      await expect(count(6)).toBeVisible();
      await spot(816, 432);
      await expect(count(11)).toBeVisible();
      await act('拆段');
      await spot(684, 312);
      await expect(count(10)).toBeVisible();
      await act('撤销');
      await expect(count(11)).toBeVisible();
      await act('绿篱');
      await spot(816, 552);
      await spot(672, 552);
      await expect(count(17)).toBeVisible();
      await act('石墙');
      const ground = button(page, '选择围栏位置');
      await ground.focus();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('Enter');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('Space');
      await expect(count(18)).toBeVisible();
      await fit(page);
      await act('保存围栏');
      await expect(button(page, '保存围栏')).toBeDisabled();
      if (!mobile) await act('回到镇中心');
      await act('建造');
      const bubble = map.locator('[data-speaker]');
      await expect(bubble).toBeVisible({ timeout: 15000 });
      await expect(map.locator('[data-paused="true"]').first()).toBeVisible();
      const bounds = (await map.boundingBox())!;
      const speech = (await bubble.boundingBox())!;
      expect(speech.x).toBeGreaterThanOrEqual(bounds.x);
      expect(speech.x + speech.width).toBeLessThanOrEqual(bounds.x + bounds.width);
      await expect(map.locator('[data-income]').first()).toHaveText(/^\+\d+$/, { timeout: 12000 });
      const initial = await map.getAttribute('data-camera');
      const box = (await map.boundingBox())!;
      const x = box.x + box.width * 0.4,
        y = box.y + box.height * 0.63;
      const before = Number(await map.getAttribute('data-zoom'));
      if (mobile) {
        const cdp = await page.context().newCDPSession(page);
        const touches = (n: number) => [
          { x: x - n, y, id: 0 },
          { x: x + n, y, id: 1 },
        ];
        await cdp.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: touches(40),
        });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: touches(58) });
        await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await cdp.detach();
      } else {
        await page.mouse.move(x, y);
        await page.mouse.wheel(0, -120);
      }
      await expect
        .poll(async () => Number(await map.getAttribute('data-zoom')))
        .toBeGreaterThan(before);
      await act('回到镇中心');
      await act('放大地图');
      if (mobile) await swipe(page, x, y, -85, 22);
      else {
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x - 85, y + 22, { steps: 6 });
        await page.mouse.up();
      }
      await expect(map).not.toHaveAttribute('data-camera', initial!);
      await expect(button(page, '面包工坊')).toBeVisible();
      await act('缩小地图');
      await act('回到镇中心');
      await expect(map).toHaveAttribute('data-camera', initial!);
      await act('面包工坊');
      await act('2 号 · 面包工坊');
      await expect(button(page, '建造 140')).toBeDisabled();
      await expect(page.getByText(/离建筑太近/)).toBeVisible();
      await act('取消');
      await act('修改镇名');
      const name = page.getByRole('textbox', { name: '小镇名称' });
      await name.fill(' ');
      await expect(button(page, '保存')).toBeDisabled();
      await name.fill('椰风镇');
      await act('保存');
      await act('2 号 · 面包工坊');
      await act('改建为麦香工坊');
      await act('搬迁');
      await spot(745, 585);
      await act('确认搬迁');
      await expect(button(page, '2 号 · 麦香工坊')).toBeVisible();
      await act('拆除');
      await page.keyboard.press('Escape');
      await expect(button(page, '拆除')).toBeFocused();
      await act('员工');
      await act('培养麦麦');
      await act('招募阿浪');
      const job = page.getByRole('combobox', { name: '阿浪的岗位' });
      await tap(job);
      await expect(page.getByRole('option', { name: /3 号 · 海风旅店/ })).toBeInViewport();
      await page.keyboard.press('Escape');
      await expect(job).toBeFocused();
      await tap(job);
      await tap(page.getByRole('option', { name: /3 号 · 海风旅店/ }));
      await expect(button(page, '3 号 · 海风旅店 · 阿浪')).toBeVisible();
      await fit(page);
      await act('宠物');
      await act('陪伴员工');
      await expect(button(page, '陪伴员工')).toHaveAttribute('aria-pressed', 'true');
      await fit(page);
      await tap(page.getByRole('button', { name: /^收取 / }));
      await tap(launch);
      await expect(button(page, '2 号 · 麦香工坊')).toBeVisible();
      await page.keyboard.press('Escape');
      await act('继续摸鱼小镇');
      await tap(close);
      await page.reload();
      await expect(button(page, '修改镇名')).toContainText('椰风镇');
      await expect(button(page, '3 号 · 海风旅店 · 阿浪')).toBeVisible();
      await act('员工');
      await expect(page.getByText('麦麦 Lv.2')).toBeVisible();
      await act('围栏');
      await expect(count(18)).toBeVisible();
      await act('拆段');
      if (!mobile) await act('缩小地图');
      await spot(684, 312);
      await expect(count(17)).toBeVisible();
      await act('重置');
      await expect(count(18)).toBeVisible();
      await act('宠物');
      await expect(button(page, '陪伴员工')).toHaveAttribute('aria-pressed', 'true');
      await act('2 号 · 麦香工坊');
      await act('拆除');
      await act('确认拆除');
      await expect(button(page, '2 号 · 麦香工坊')).toHaveCount(0);
      await fit(page);
      await tap(page.getByRole('link', { name: '返回游戏' }));
      await expect(page.getByRole('button', { name: /摸鱼小镇.*再玩一次/ })).toBeVisible();
    });
  }
