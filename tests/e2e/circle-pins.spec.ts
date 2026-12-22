import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { noOverflow, post, setup } from './fish-circle-fixture';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: independent pins, thumbnails, detail and pagination`, async ({
      page,
    }, info) => {
      test.setTimeout(60000);
      const mobile = page.viewportSize()!.width <= 760;
      const press = (button: Locator) => (mobile ? button.tap() : button.click());
      await page.addInitScript(
        ({ id, mode }) => {
          localStorage.setItem('fish-island:skin', id);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { id: skin.id, mode },
      );
      const state = await setup(page);
      const panel = page.getByRole('complementary', { name: '置顶动态', exact: true });
      const list = panel.getByRole('region', { name: '置顶动态滚动区' });
      const card = page.getByRole('article');
      const more = card.getByRole('button', { name: '更多动态操作' });
      const select = async (name: string) => {
        await press(more);
        const item = page.getByRole('menuitem', { name, exact: true });
        if (!mobile) await item.hover();
        await press(item);
      };
      const toggle = panel.getByRole('button', { name: /^置顶动态/ });
      if (mobile) await expect(toggle).toHaveAttribute('aria-expanded', 'true');
      await expect(panel.getByText('暂无置顶动态')).toBeVisible();
      await press(card.getByRole('button', { name: '评论 0' }));
      const draft = card.getByRole('textbox', { name: '评论内容' });
      await draft.fill('未发送的草稿');
      const requests = state.feedRequests;
      state.media = ['post', 'avatar', 'cover', 'post'].map((name) => ({
        type: 'image',
        url: `https://circle.test/${name}.svg`,
      }));
      const write = Promise.withResolvers<void>();
      const read = Promise.withResolvers<void>();
      await page.route(
        '**/api/moments/top',
        async (route) => {
          await write.promise;
          await route.fallback();
        },
        { times: 1 },
      );
      await page.route(
        '**/api/moments/right/list',
        async (route) => {
          await read.promise;
          await route.fulfill({ status: 503 });
        },
        { times: 1 },
      );
      await select('右侧置顶');
      await expect(more).toBeDisabled();
      await expect(page.getByText('正在更新置顶…')).toBeVisible();
      write.resolve();
      await expect(panel.getByText('正在加载置顶动态…')).toBeVisible();
      read.resolve();
      await expect(panel.getByRole('alert')).toContainText('503');
      await press(panel.getByRole('button', { name: '重试置顶动态' }));
      const pin = panel.getByRole('button', { name: /^查看置顶动态/ });
      await expect(pin.getByRole('img')).toHaveCount(3);
      await expect(pin.getByText('+1')).toBeVisible();
      if (mobile) {
        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        await expect(pin).toBeHidden();
        await toggle.tap();
        await expect(toggle).toHaveAttribute('aria-expanded', 'true');
        await expect(pin).toBeVisible();
      }
      await expect(card).toHaveAttribute('data-pinned', 'false');
      await expect(draft).toHaveValue('未发送的草稿');
      expect(state.feedRequests).toBe(requests);
      await noOverflow(page);
      await pin.scrollIntoViewIfNeeded();
      if (!mobile) {
        const panelBox = (await panel.boundingBox())!;
        expect(panelBox.x + panelBox.width).toBeLessThanOrEqual(page.viewportSize()!.width - 92);
      }
      await page.screenshot({ path: info.outputPath('pins.png') });
      const feed = page.getByRole('region', { name: '鱼小圈列表滚动区' });
      const position = await feed.evaluate((el) => el.scrollTop);
      await press(pin.getByRole('img').first());
      const detail = page.getByRole('region', { name: '动态详情', exact: true });
      await expect(detail.getByRole('button', { name: '查看图片 4' })).toBeVisible();
      await expect(page).toHaveURL(/momentId=1001/);
      await press(detail.getByRole('button', { name: '返回鱼小圈' }));
      await expect(pin).toBeFocused();
      expect(await feed.evaluate((el) => el.scrollTop)).toBe(position);
      await expect(draft).toHaveValue('未发送的草稿');
      expect(state.feedRequests).toBe(requests);
      await select('小圈置顶');
      await expect(card).toHaveAttribute('data-pinned', 'true');
      await expect(pin).toBeVisible();
      expect(state.rightTop).toBe(true);
      await press(pin);
      await expect(detail.getByRole('article')).toHaveAttribute('data-pinned', 'true');
      await select('取消右侧置顶');
      await expect(page.getByText('已取消右侧置顶', { exact: true })).toBeVisible();
      await press(detail.getByRole('button', { name: '返回鱼小圈' }));
      await expect(panel.getByText('暂无置顶动态')).toBeVisible();
      await press(more);
      await expect(page.getByRole('menuitem', { name: '右侧置顶', exact: true })).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(card).toHaveAttribute('data-pinned', 'true');
      expect(state.top).toBe(true);
      await select('取消小圈置顶');
      await expect(card).toHaveAttribute('data-pinned', 'false');
      expect(state.rightTop).toBe(false);

      const old = {
        ...post,
        id: '899',
        isRightTop: 1,
        content: '未加载的旧动态',
        mediaJson: [{ type: 'image', url: 'https://circle.test/cover.svg' }],
      };
      const pages: number[] = [];
      await page.route('**/api/moments/right/list', (route) => {
        const { current, userId } = route.request().postDataJSON() as {
          current: number;
          userId?: string;
        };
        if (userId) return route.fallback();
        pages.push(current);
        if (pages.length === 2) return route.fulfill({ status: 503 });
        const records =
          current === 1
            ? Array.from({ length: 10 }, (_, i) => ({
                ...old,
                id: String(800 + i),
                content: `侧栏动态 ${i + 1}`,
              }))
            : [{ ...old, id: '809' }, old];
        return route.fulfill({ json: { code: 0, data: { records, total: 11 } } });
      });
      await page.route('**/api/moments/detail?id=899', (route) =>
        route.fulfill({ json: { code: 0, data: old } }),
      );
      await press(page.getByRole('button', { name: '刷新动态' }));
      await expect(pin).toHaveCount(10);
      await list.scrollIntoViewIfNeeded();
      await pin.first().focus();
      await expect(pin.first()).toBeFocused();
      if (!mobile) await list.hover();
      const rail = list.locator('..').locator('[data-orientation="vertical"]');
      await expect(rail).toHaveCSS('visibility', mobile ? 'hidden' : 'visible');
      if (!mobile) await expect(rail).toHaveCSS('opacity', '1');
      const gap = await list.evaluate((el) => [
        el.scrollWidth - el.clientWidth,
        parseFloat(getComputedStyle(el).paddingRight),
      ]);
      expect(gap).toEqual([0, mobile ? 20 : 24]);
      if (mobile) {
        const session = await page.context().newCDPSession(page);
        const box = (await list.boundingBox())!;
        const x = box.x + box.width / 2;
        const y = box.y + box.height - 50;
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (let i = 1; i <= 5; i++) {
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - i * 30 }],
          });
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await session.detach();
      } else {
        await page.mouse.wheel(0, 300);
      }
      await expect.poll(() => list.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await list.focus();
      await page.keyboard.press('End');
      await expect(list.getByRole('alert')).toContainText('503');
      await expect(pin).toHaveCount(10);
      await press(list.getByRole('button', { name: '重试置顶动态' }));
      await expect(pin).toHaveCount(11);
      await expect(list.getByText('已全部加载')).toBeVisible();
      expect(pages).toEqual([1, 2, 2]);
      await expect(card).not.toContainText(old.content);
      await pin.last().focus();
      await expect(pin.last()).toBeFocused();
      await press(pin.last().getByText(old.content));
      await expect(detail.getByText(old.content)).toBeVisible();
      await page.goBack();
      await expect(pin.last()).toBeFocused();
      await expect(pin.last()).toBeInViewport();
      await press(page.getByRole('button', { name: '我的鱼小圈', exact: true }).last());
      await expect.poll(() => state.rightFilter).toBe('123');
      await noOverflow(page);
    });
  }
}

test('non-admin can open an image-only pin even if the thumbnail fails', async ({ page }) => {
  const state = await setup(page, false, { role: 'user' });
  const panel = page.getByRole('complementary', { name: '置顶动态', exact: true });
  const more = page.getByRole('button', { name: '更多动态操作' });
  await more.click();
  await expect(page.getByRole('menuitem', { name: /置顶/ })).toHaveCount(0);
  await page.keyboard.press('Escape');
  state.rightTop = true;
  state.text = '';
  state.media = [{ type: 'image', url: 'https://circle.test/broken.svg' }];
  await page.getByRole('button', { name: '刷新动态' }).click();
  const item = panel.getByRole('button', { name: /^查看置顶动态/ });
  await expect(item.getByRole('alert')).toContainText('图片未能加载');
  await item.press('Enter');
  await expect(
    page
      .getByRole('region', { name: '动态详情', exact: true })
      .getByRole('button', { name: '查看图片 1' }),
  ).toBeVisible();
});
