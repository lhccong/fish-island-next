import { expect, test, type Route } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupChatMenu } from './chat-menu-fixture';

test.setTimeout(60_000);

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: extract and copy text from a chat image`, async ({ page }, info) => {
      const first = 'https://menu.test/image.png';
      const second = 'https://menu.test/second.png';
      const text = `第一行\n${'长'.repeat(200)}\n${'图片识别文字\n'.repeat(45)}末行`;
      const requests: Route[] = [];
      const fixture = await setupChatMenu(page, skin.id, mode, 'user', async () => {
        await page.route(second, (route) =>
          route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="160" height="80"/>',
          }),
        );
        await page.route('**/api/chat/image/ocr', (route) => {
          requests.push(route);
        });
      });
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('保留草稿');
      fixture.push('1', '只有文字');
      fixture.push('2', `[img]${first}[/img][img]${second}[/img]`);
      const bubble = page.locator('[data-message-id="2"]').getByRole('group');
      const image = bubble.locator(`img[src="${second}"]`);
      const mobile = page.viewportSize()!.width <= 760;
      const menu = page.getByRole('menu', { name: '消息操作' });
      const dialog = page.getByRole('dialog', { name: '提取图中文字' });
      const close = dialog.getByRole('button', { name: '关闭文字提取' });
      const viewport = dialog.getByRole('region', { name: '识别结果' });
      const open = async (label = '提取图中文字') => {
        const option = menu.getByRole('menuitem', { name: label, exact: true });
        await expect(option).toBeVisible();
        if (mobile) await option.tap();
        else await option.click();
        await expect(dialog.getByRole('status').filter({ hasText: '正在提取文字' })).toBeVisible();
      };

      const plain = page.locator('[data-message-id="1"]').getByRole('group');
      await plain.focus();
      await page.keyboard.press('Shift+F10');
      await expect(menu).toBeVisible();
      await expect(menu.getByRole('menuitem', { name: /提取图中文字/ })).toHaveCount(0);
      await page.keyboard.press('Escape');
      await expect(plain).toBeFocused();

      await image.scrollIntoViewIfNeeded();
      if (mobile) {
        const touch = await page.context().newCDPSession(page);
        const box = (await image.boundingBox())!;
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: box.x + box.width / 2, y: box.y + box.height / 2 }],
        });
        await expect(menu).toBeVisible();
        await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await touch.detach();
      } else {
        await image.click({ button: 'right' });
      }
      await open();
      await expect.poll(() => requests.length).toBe(1);
      expect(requests[0]!.request().postDataJSON()).toEqual({ url: second });
      await requests[0]!.fulfill({ json: { code: 50001, message: '图片服务器暂时不可用' } });
      await expect(dialog.getByRole('alert')).toHaveText('图片服务器暂时不可用');
      const retry = dialog.getByRole('button', { name: '重试', exact: true });
      if (mobile) await retry.tap();
      else await retry.click();
      await expect.poll(() => requests.length).toBe(2);
      expect(requests[1]!.request().postDataJSON()).toEqual({ url: second });
      await requests[1]!.fulfill({ json: { code: 0, data: text } });
      await expect(viewport).toContainText('末行');
      await expect(viewport.locator('..').locator('[data-orientation="vertical"]')).toBeAttached();
      const layout = await viewport.evaluate((element) => {
        const track = element.parentElement!.querySelector<HTMLElement>(
          '[data-orientation="vertical"]',
        )!;
        const content = element.querySelector('p')!;
        const style = getComputedStyle(track);
        return {
          horizontalOverflow: element.scrollWidth - element.clientWidth,
          verticalOverflow: element.scrollHeight - element.clientHeight,
          textRightGap:
            track.getBoundingClientRect().left - content.getBoundingClientRect().right + 4,
          scrollbarVisible: style.visibility === 'visible' && Number(style.opacity) > 0,
          wraps: getComputedStyle(content).whiteSpace === 'pre-wrap',
        };
      });
      expect(layout.horizontalOverflow).toBeLessThanOrEqual(1);
      expect(layout.verticalOverflow).toBeGreaterThan(0);
      expect(layout.textRightGap).toBeGreaterThanOrEqual(mobile ? 8 : 12);
      expect(layout.scrollbarVisible).toBe(!mobile);
      expect(layout.wraps).toBe(true);
      if (skin.id === 'moyu-island' || skin.id === 'wps')
        await dialog.screenshot({ path: info.outputPath('ocr-result.png') });
      const distanceFromTop = () => viewport.evaluate((element) => element.scrollTop);
      const distanceFromBottom = () =>
        viewport.evaluate(
          (element) => element.scrollHeight - element.clientHeight - element.scrollTop,
        );
      if (mobile) {
        const touch = await page.context().newCDPSession(page);
        try {
          const box = (await viewport.boundingBox())!;
          const x = box.x + box.width / 2;
          for (const toBottom of [true, false]) {
            const distance = toBottom ? distanceFromBottom : distanceFromTop;
            const start = box.y + box.height * (toBottom ? 0.9 : 0.1);
            const step = (box.height * (toBottom ? -0.8 : 0.8)) / 6;
            for (let drag = 0; drag < 12 && (await distance()) > 2; drag++) {
              await touch.send('Input.dispatchTouchEvent', {
                type: 'touchStart',
                touchPoints: [{ x, y: start }],
              });
              for (let move = 1; move <= 6; move++) {
                await touch.send('Input.dispatchTouchEvent', {
                  type: 'touchMove',
                  touchPoints: [{ x, y: start + move * step }],
                });
                await page.evaluate(() => new Promise(requestAnimationFrame));
              }
              await touch.send('Input.dispatchTouchEvent', {
                type: 'touchCancel',
                touchPoints: [],
              });
            }
            await expect.poll(distance).toBeLessThanOrEqual(2);
          }
        } finally {
          await touch.detach();
        }
      } else {
        await viewport.press('End');
        await expect.poll(distanceFromBottom).toBeLessThanOrEqual(2);
        await viewport.press('Home');
        await expect.poll(distanceFromTop).toBe(0);
      }
      const copy = dialog.getByRole('button', { name: '复制文字' });
      expect((await copy.boundingBox())!.height).toBe(mobile ? 44 : 32);
      await fixture.failClipboard(true);
      if (mobile) await copy.tap();
      else await copy.click();
      await expect(dialog.getByText('复制失败，可选中文字手动复制')).toBeVisible();
      await fixture.failClipboard(false);
      if (mobile) await copy.tap();
      else await copy.click();
      await expect.poll(fixture.clipboardText).toBe(text);
      if (mobile) await close.tap();
      else await page.keyboard.press('Escape');
      await expect(bubble).toBeFocused();

      await page.keyboard.press('Shift+F10');
      await open('提取图中文字（图片 1）');
      await expect.poll(() => requests.length).toBe(3);
      expect(requests[2]!.request().postDataJSON()).toEqual({ url: first });
      await requests[2]!.fulfill({ json: { code: 0, data: '' } });
      await expect(dialog.getByText('未识别到文字')).toBeVisible();
      await expect(copy).toHaveCount(0);
      if (mobile) await close.tap();
      else await close.click();
      await expect(bubble).toBeFocused();

      await page.evaluate(() => {
        const send = window.fetch.bind(window);
        window.fetch = (input, init) => {
          if (typeof input === 'string' && input.endsWith('/api/chat/image/ocr')) {
            init?.signal?.addEventListener(
              'abort',
              () => {
                document.documentElement.dataset.ocrCancelled = 'true';
              },
              { once: true },
            );
          }
          return send(input, init);
        };
      });
      await page.keyboard.press('Shift+F10');
      await open('提取图中文字（图片 2）');
      await expect.poll(() => requests.length).toBe(4);
      if (mobile) await close.tap();
      else await close.click();
      await expect(dialog).toHaveCount(0);
      await expect(page.locator('html')).toHaveAttribute('data-ocr-cancelled', 'true');
      await requests[3]!.abort();
      await expect(draft).toHaveText('保留草稿');
      expect(fixture.stats()).toMatchObject({ connections: 1, historyRequests: 1 });
      expect(fixture.stats().commands.filter((command) => command.type !== 1)).toHaveLength(0);
    });
  }
