import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';

const legacy = { breakfast: ['豆浆'], lunch: ['米粉'], dinner: ['烤鱼'], night: [] };

async function setup(page: Page, skin: string, mode: string) {
  await page.addInitScript(
    ({ skin, mode, legacy }) => {
      localStorage.setItem('fish-island:skin', skin);
      localStorage.setItem('fish-island:color-mode', mode);
      localStorage.setItem('fish-island:work-time-position', '{"x":0.8,"y":0.55}');
      if (!sessionStorage.getItem('meal-test')) {
        sessionStorage.setItem('meal-test', 'true');
        localStorage.setItem('foodOptions', JSON.stringify(legacy));
      }
      for (const base of [location.origin, 'https://api.yucoder.cn']) {
        sessionStorage.setItem(
          'fish-island-next.session:' + encodeURIComponent(base),
          JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
        );
      }
    },
    { skin, mode, legacy },
  );
  await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
  await page.route('**/api/user/get/login', (route) =>
    route.fulfill({
      json: { code: 0, data: { id: 'synthetic-meal', userName: '合成用户', userRole: 'user' } },
    }),
  );
  await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
  await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
}

async function layout(dialog: Locator, mobile: boolean) {
  const metrics = await dialog.evaluate((el) => {
    const view = el.querySelector('[data-radix-scroll-area-viewport]')!;
    const box = el.getBoundingClientRect();
    return {
      overflow: [document.documentElement, el, view, ...el.querySelectorAll('textarea')].some(
        (node) => node.scrollWidth > node.clientWidth + 1,
      ),
      gutter: parseFloat(getComputedStyle(view).paddingRight),
      inside: box.top >= 0 && box.left >= 0 && box.bottom <= innerHeight && box.right <= innerWidth,
    };
  });
  expect(metrics).toEqual({ overflow: false, inside: true, gutter: mobile ? 20 : 24 });
}

async function scrollEditor(page: Page, view: Locator, mobile: boolean) {
  const rail = view.locator('..').locator('[data-orientation="vertical"]');
  await view.focus();
  await expect(rail).toHaveCSS('visibility', mobile ? 'hidden' : 'visible');
  if (mobile) {
    const cdp = await page.context().newCDPSession(page);
    const box = (await view.boundingBox())!;
    const point = { x: box.x + box.width - 12, y: box.y + box.height - 16 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [point] });
    for (let i = 1; i <= 6; i++) {
      await cdp.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ ...point, y: point.y - 30 * i }],
      });
    }
    // 模拟手指停稳再松开，避免浏览器把下一次轻触当作停止惯性滚动。
    await page.waitForTimeout(180);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await cdp.detach();
  } else {
    await expect(rail).toHaveCSS('opacity', '1');
    await view.press('PageDown');
  }
  await expect.poll(() => view.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
  if (mobile) {
    await view.getByRole('textbox', { name: '夜宵' }).scrollIntoViewIfNeeded();
    await view.evaluate((node) => node.scrollTo({ top: node.scrollHeight, behavior: 'instant' }));
  } else {
    await view.press('End');
  }
  await expect
    .poll(() => view.evaluate((node) => node.scrollHeight - node.clientHeight - node.scrollTop))
    .toBeLessThan(2);
}

for (const width of [1280, 375, 390]) {
  const mobile = width < 760;
  test.describe(`${width}px 今天吃什么`, () => {
    test.use({ viewport: { width, height: 844 }, hasTouch: mobile, isMobile: mobile });
    for (const { id } of builtinSkins)
      for (const mode of ['light', 'dark']) {
        test(`${id} ${mode}`, async ({ page }, info) => {
          const press = (el: Locator) => (mobile ? el.tap() : el.click());
          const button = (name: string) => page.getByRole('button', { name, exact: true });
          const radio = (name: string) => page.getByRole('radio', { name });
          const field = (name: string) => page.getByRole('textbox', { name, exact: true });
          const picker = page.getByRole('dialog', { name: '今天吃什么' });
          const editor = page.getByRole('dialog', { name: '菜式设置' });
          const capture = async (name: string) => {
            if (id === 'whale-bay' || id === 'pixel-island')
              await page.screenshot({ path: info.outputPath(name + '.png') });
          };
          await setup(page, id, mode);
          const entry = button('今天吃什么');
          await expect(entry).toBeVisible();
          const target = (await entry.boundingBox())!;
          const from = { x: target.x + 22, y: target.y + 22 };
          const to = { x: from.x - 70, y: from.y + 25 };
          if (mobile) {
            const cdp = await page.context().newCDPSession(page);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
            await page.waitForTimeout(180);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await cdp.detach();
          } else {
            await page.mouse.move(from.x, from.y);
            await page.mouse.down();
            await page.mouse.move(to.x, to.y, { steps: 3 });
            await page.mouse.up();
          }
          await expect(picker).toHaveCount(0);
          await expect.poll(async () => (await entry.boundingBox())!.x).toBeLessThan(target.x - 50);
          const icon = (await page.locator('[data-work-icon]').boundingBox())!;
          const [x, y] = [icon.x + icon.width / 2, icon.y + icon.height / 2];
          if (mobile) await page.touchscreen.tap(x, y);
          else await page.mouse.click(x, y);
          await expect(picker).toBeVisible();
          await expect(radio('午餐')).toBeChecked();
          await layout(picker, mobile);
          const start = button('开始推荐');
          if (!mobile) await start.hover();
          expect((await start.boundingBox())!.height).toBe(mobile ? 44 : 32);
          await press(start);
          await expect(picker.getByRole('status')).toHaveText('正在选餐');
          await expect(button('菜式设置')).toBeDisabled();
          await expect(radio('夜宵')).toBeDisabled();
          await layout(picker, mobile);
          await press(button('停止'));
          await expect(picker).toContainText('米粉');
          await capture('picked');
          await press(radio('晚餐'));
          await press(start);
          await press(button('停止'));
          await expect(picker).toContainText('烤鱼');
          await press(radio('夜宵'));
          await expect(start).toBeDisabled();
          await expect(picker).toContainText('暂无菜式');
          await layout(picker, mobile);
          await press(button('菜式设置'));
          await expect(editor).toBeVisible();
          await layout(editor, mobile);
          await field('早餐').focus();
          await expect(field('早餐')).toHaveValue('豆浆');
          await capture('editor');
          await scrollEditor(page, page.getByRole('region', { name: '编辑菜谱' }), mobile);
          await field('夜宵').fill('炒面');
          await expect(field('夜宵')).toBeFocused();
          let requests = 0;
          const recordRequest = (request: { url: () => string }) => {
            if (request.url().includes('/api/')) requests++;
          };
          page.on('request', recordRequest);
          await page.evaluate(async () => {
            const { useAppearanceStore } = await import('/src/features/appearance/index.ts');
            const original = useAppearanceStore.getState();
            original.setSkinId(original.skinId === 'wechat' ? 'wps' : 'wechat');
            original.setColorMode(original.colorMode === 'dark' ? 'light' : 'dark');
          });
          await expect(field('夜宵')).toHaveValue('炒面');
          await page.evaluate(
            async ({ id, mode }) => {
              const { useAppearanceStore } = await import('/src/features/appearance/index.ts');
              useAppearanceStore.getState().setSkinId(id);
              useAppearanceStore.getState().setColorMode(mode);
            },
            { id, mode },
          );
          await expect(page.locator('html')).toHaveAttribute('data-skin', id);
          await expect(field('夜宵')).toHaveValue('炒面');
          page.off('request', recordRequest);
          expect(requests).toBe(0);
          await press(button('编辑 JSON'));
          const json = field('菜谱 JSON');
          const draft = await json.inputValue();
          await json.fill('{}');
          await press(button('保存'));
          await expect(editor.getByRole('alert')).toContainText('breakfast');
          await layout(editor, mobile);
          await json.fill(draft);
          await press(button('分餐编辑'));
          await page.evaluate(() => {
            const save = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
              if (key !== 'foodOptions') return save.call(this, key, value);
              Storage.prototype.setItem = save;
              throw new Error('synthetic');
            };
          });
          await press(button('保存'));
          await expect(editor.getByRole('alert')).toContainText('保存失败');
          await expect(field('夜宵')).toHaveValue('炒面');
          await press(button('保存'));
          await expect(button('菜式设置')).toBeFocused();
          await expect(picker).toContainText('菜谱已保存');
          await press(start);
          await press(button('停止'));
          await expect(picker).toContainText('炒面');
          await press(button('关闭今天吃什么'));
          await expect(entry).toBeFocused();
          await page.reload({ waitUntil: 'domcontentloaded' });
          await press(button('工作时间设置'));
          await field('午饭时间').fill('12:21');
          await capture('work');
          await press(entry);
          await press(button('菜式设置'));
          await expect(field('夜宵')).toHaveValue('炒面');
          await press(button('恢复默认'));
          await press(button('保存'));
          expect(await page.evaluate(() => localStorage.getItem('foodOptions'))).toBeNull();
          await press(radio('全部'));
          await press(start);
          await page.keyboard.press('Escape');
          await expect(entry).toBeFocused();
          await expect(field('午饭时间')).toHaveValue('12:21');
          await press(button('关闭工作时间'));
          await page.evaluate(() => localStorage.setItem('foodOptions', '{'));
          await entry.press('Enter');
          await expect(picker.getByRole('alert')).toContainText('无法读取');
          await expect(picker.getByRole('alert')).toBeInViewport({ ratio: 1 });
          await layout(picker, mobile);
          await capture('error');
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await press(start);
          await expect(picker).toContainText('按停止揭晓');
          await press(button('停止'));
          await expect(button('再选一次')).toBeEnabled();
          await press(button('关闭今天吃什么'));
        });
      }
  });
}
