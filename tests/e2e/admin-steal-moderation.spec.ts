import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';
import { noOverflow } from './fish-circle-fixture';

const accountId = '9223372036854775807';
const firstPage = Array.from({ length: 20 }, (_, index) => ({
  id: String(index + 101),
  name: `合成岛友 ${index + 1}`,
  avatar: null,
}));
const restricted = { id: accountId, name: '合成偷菜封禁', avatar: null };

async function scrollToNext(page: Page, viewport: Locator, requested: () => boolean) {
  const width = page.viewportSize()!.width;
  if (width > 760) {
    await viewport.hover();
    await page.mouse.wheel(0, 2500);
    return;
  }
  const client = await page.context().newCDPSession(page);
  const box = (await viewport.boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height - 24;
  try {
    for (let swipe = 0; swipe < 8 && !requested(); swipe++) {
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      for (let step = 1; step <= 6; step++) {
        await client.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x, y: y - ((box.height - 72) * step) / 6 }],
        });
      }
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    }
  } finally {
    await client.detach();
  }
}

for (const { id: skin } of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin} ${mode} lists and releases existing steal restrictions`, async ({
      page,
    }, info) => {
      await page.route(
        (url) => url.hostname !== '127.0.0.1' && url.hostname !== 'localhost',
        (route) => route.abort(),
      );
      await setupAdmin(page, skin, mode);
      let finishInitial!: () => void;
      const initial = new Promise<void>((resolve) => {
        finishInitial = resolve;
      });
      let rejectList = true;
      let rejectRelease = true;
      let released = false;
      const requests: string[] = [];
      const mutations: Record<string, string>[] = [];
      await page.route('**/api/admin/moderation?*', async (route) => {
        const query = new URL(route.request().url()).searchParams;
        const kind = query.get('kind');
        const after = query.get('after');
        requests.push(`${kind}:${after ?? ''}`);
        if (kind === 'STEAL' && rejectList) {
          await initial;
          return route.fulfill({ status: 503, json: {} });
        }
        const records =
          kind === 'SCRIPT'
            ? [{ ...restricted, name: '合成通用脚本封禁' }]
            : kind !== 'STEAL' || released
              ? []
              : after
                ? [restricted]
                : firstPage;
        return route.fulfill({
          json: {
            code: 0,
            data: {
              records,
              hasMore: kind === 'STEAL' && records.length === firstPage.length,
            },
          },
        });
      });
      await page.route('**/api/steal/admin/ban?*', (route) => {
        expect(route.request().method()).toBe('POST');
        expect(route.request().headers()['test-session']).toBe('synthetic-value');
        mutations.push(Object.fromEntries(new URL(route.request().url()).searchParams));
        released = !rejectRelease;
        return route.fulfill({
          json: rejectRelease ? { code: 50000, message: '合成解禁失败' } : { code: 0, data: true },
        });
      });

      const mobile = page.viewportSize()!.width <= 760;
      const press = (locator: Locator) => (mobile ? locator.tap() : locator.click());
      await page.goto('/admin/moderation', { waitUntil: 'domcontentloaded' });
      const tab = page.getByRole('button', { name: '偷菜封禁', exact: true });
      await press(tab);
      await expect(tab).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const list = page.getByRole('region', { name: '偷菜封禁名单' });
      await expect(list.getByRole('status')).toContainText('正在加载偷菜封禁名单…');
      finishInitial();
      await expect(list.getByRole('alert')).toContainText('HTTP 503');
      rejectList = false;
      await press(list.getByRole('button', { name: '重试' }));
      await expect(list.getByText('合成岛友 1', { exact: true })).toBeVisible();
      await page.screenshot({
        path: info.outputPath('steal-moderation.png'),
        animations: 'disabled',
      });

      const viewport = list.locator('xpath=ancestor::*[@data-radix-scroll-area-viewport][1]');
      const next = `STEAL:${firstPage.at(-1)!.id}`;
      await scrollToNext(page, viewport, () => requests.includes(next));
      await expect(list.getByText('已全部加载')).toBeVisible();
      expect(requests.filter((request) => request === next)).toHaveLength(1);
      expect(await viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
      const action = list.getByRole('button', { name: /解禁偷菜 · 合成偷菜封禁/ });
      expect((await action.boundingBox())?.height).toBe(mobile ? 44 : 32);
      await press(action);
      const dialog = page.getByRole('dialog', { name: '解禁偷菜' });
      await expect(dialog.getByText('解除「合成偷菜封禁」的偷菜封禁？')).toBeVisible();
      const confirm = dialog.getByRole('button', { name: '确认解除', exact: true });
      await confirm.focus();
      await page.keyboard.press('Escape');
      await expect(action).toBeFocused();
      await press(action);
      await press(confirm);
      await expect(dialog.getByRole('alert')).toHaveText('合成解禁失败');
      rejectRelease = false;
      await press(confirm);
      await expect(list.getByText('已为「合成偷菜封禁」解禁偷菜')).toBeVisible();
      await expect(action).toHaveCount(0);
      expect(mutations).toEqual([
        { userId: accountId, banned: 'false' },
        { userId: accountId, banned: 'false' },
      ]);
      await press(list.getByRole('button', { name: '刷新' }));
      await expect(list.getByText('当前没有偷菜封禁用户')).toBeVisible();
      await press(page.getByRole('button', { name: '脚本封禁', exact: true }));
      await expect(page.getByText('合成通用脚本封禁')).toBeVisible();
      await noOverflow(page);
    });
  }
