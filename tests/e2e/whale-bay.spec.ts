import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins, getSkinTokens } from '../../src/skins/builtin';
import { scrollRegion } from './account-menu-layout';
import { setupChatMenu } from './chat-menu-fixture';

const sources = Array.from({ length: 16 }, (_, i) => ({
  id: i + 1,
  name: '来源' + (i + 1),
  categoryName: i % 2 ? '技术' : '综合',
  data: Array.from({ length: i === 0 ? 15 : 1 }, (_, j) => ({
    title: '话题 ' + (i + 1) + ' / ' + (j + 1),
    url: 'https://example.com/' + i + '/' + j,
    followerCount: 123456,
  })),
}));
const mobile = (page: Page) => page.viewportSize()!.width <= 760;
function activate(page: Page, item: Locator) {
  return mobile(page) ? item.tap() : item.click();
}
function button(page: Page | Locator, name: string) {
  return page.getByRole('button', { name, exact: true });
}
async function checkScroll(page: Page, region: Locator) {
  const phone = mobile(page);
  const inset = await region.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd));
  expect(inset).toBe(phone ? 20 : 24);
  const controls = region.locator('button:enabled, input:enabled');
  async function checkFocus(control: Locator) {
    await control.focus();
    await expect(control).toBeFocused();
    await expect(control).toBeInViewport({ ratio: 1 });
    const box = (await control.boundingBox())!;
    const viewport = (await region.boundingBox())!;
    expect(box.x - viewport.x).toBeGreaterThanOrEqual(4);
    expect(viewport.x + viewport.width - box.x - box.width).toBeGreaterThanOrEqual(inset - 1);
    expect(box.y - viewport.y).toBeGreaterThanOrEqual(3);
    expect(viewport.y + viewport.height - box.y - box.height).toBeGreaterThanOrEqual(3);
  }
  await region.press('Home');
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBe(0);
  await checkFocus(controls.first());
  await scrollRegion(page, region, phone);
  await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
  const rail = region.locator('..').locator('[data-orientation="vertical"]');
  await expect(rail).toHaveCSS('visibility', phone ? 'hidden' : 'visible');
  if (!phone) await expect(rail).toHaveCSS('opacity', '1');
  await region.press('End');
  await expect
    .poll(() => region.evaluate((el) => el.scrollHeight - el.clientHeight - el.scrollTop))
    .toBeLessThanOrEqual(1);
  await checkFocus(controls.last());
  expect(await region.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
}
async function layout(page: Page) {
  expect(
    await page.evaluate(() => {
      const visible = [
        ...document.querySelectorAll(
          'main,[role="dialog"],[data-radix-scroll-area-viewport],aside',
        ),
      ].filter((el) => el.getClientRects().length);
      return (
        document.documentElement.scrollWidth <= innerWidth &&
        visible.every((el) => {
          const r = el.getBoundingClientRect();
          return r.left >= -1 && r.right <= innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1;
        })
      );
    }),
  ).toBe(true);
}
function rgb(hex: string) {
  return (
    'rgb(' +
    hex
      .slice(1)
      .match(/../g)!
      .map((part) => parseInt(part, 16))
      .join(', ') +
    ')'
  );
}

test.setTimeout(90000);
for (const mode of ['light', 'dark'] as const) {
  for (const skin of builtinSkins) {
    test(`appearance ${skin.id} ${mode}: switch, retry, scroll and restore`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (e) => errors.push(e.message));
      let requests = 0;
      let phase = 'loading';
      let release!: () => void;
      const gate = new Promise<void>((resolve) => {
        release = resolve;
      });
      await page.route('**/api/hot/list', async (route) => {
        requests++;
        const state = phase;
        if (state === 'loading') {
          await gate;
          return route.fulfill({ status: 503, body: 'unavailable' });
        }
        return route.fulfill({ json: { code: 0, data: state === 'empty' ? [] : sources } });
      });
      await page.goto('/');
      const loading = page.getByRole('status').filter({ hasText: '正在获取各平台热榜' });
      await expect(loading).toBeVisible();
      const trigger = button(page, '切换主题');
      const dialog = page.getByRole('dialog', { name: '主题模式' });
      await activate(page, trigger);
      const before = requests;
      await activate(page, button(dialog, mode === 'light' ? '明亮模式' : '暗夜模式'));
      const option = button(dialog, skin.name);
      if (!mobile(page)) await option.hover();
      await activate(page, option);
      await expect(option).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      const preview = button(dialog, '鲸屿潮汐').locator('[class*="previewHeading"]');
      await expect(preview).toHaveCSS(
        'background-image',
        mode === 'light' ? /day-small.webp/ : /night-small.webp/,
      );
      await checkScroll(page, dialog.getByRole('region', { name: '主题选项' }));
      await layout(page);
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await expect(loading).toBeVisible();
      await expect(loading.locator('svg')).toBeVisible();
      expect(requests).toBe(before);
      await layout(page);
      phase = 'empty';
      release();
      await expect(page.getByRole('alert')).toBeVisible();
      await layout(page);
      await activate(page, button(page, '重试'));
      await expect(page.getByText('暂时没有热榜内容', { exact: true })).toBeVisible();
      await layout(page);
      phase = 'ready';
      await activate(page, button(page, '刷新热榜'));
      await expect(page.getByRole('link', { name: '话题 1 / 1', exact: true })).toBeVisible();
      await layout(page);
      if (skin.id !== 'wps') {
        const settings = button(page, '设置');
        expect((await settings.boundingBox())!.height).toBe(mobile(page) ? 44 : 32);
        await activate(page, settings);
        const panel = page.getByRole('dialog', { name: '热榜设置' });
        await expect(button(panel, '恢复全部来源')).toBeDisabled();
        const first = panel.getByRole('checkbox').first();
        await first.focus();
        await first.press('Space');
        await expect(first).not.toBeChecked();
        await checkScroll(page, panel.getByRole('region', { name: '热榜设置来源' }));
        await layout(page);
        await activate(page, button(panel, '恢复全部来源'));
        await expect(first).toBeChecked();
        await activate(page, button(panel, '关闭'));
        await expect(settings).toBeFocused();
      }
      await page.reload();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(page.getByRole('link', { name: '话题 1 / 1', exact: true })).toBeVisible();
      await activate(page, trigger);
      await activate(page, button(dialog, '网站设置'));
      const select = page.getByRole('combobox', { name: '界面字号' });
      await activate(page, select);
      await expect(page.getByRole('listbox')).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(select).toBeFocused();
      await page.keyboard.press('Escape');
      await expect(trigger).toBeFocused();
      await page.goto('/foundation');
      await expect(button(page, skin.name)).toHaveAttribute('aria-pressed', 'true');
      await layout(page);
      expect(errors).toEqual([]);
    });
  }
  test(`whale bay ${mode}: sources, cards and image fallback`, async ({ page }) => {
    await page.addInitScript((mode) => {
      localStorage.setItem('fish-island:skin', 'whale-bay');
      localStorage.setItem('fish-island:color-mode', mode);
    }, mode);
    let calls = 0;
    await page.route('**/api/hot/list', (route) => {
      calls++;
      return route.fulfill({ json: { code: 0, data: sources } });
    });
    await page.goto('/');
    const navigation = page.getByRole('navigation', { name: '主要功能' });
    if (mobile(page)) {
      await activate(page, navigation.getByRole('link', { name: '发现' }));
      await expect(page.getByRole('navigation', { name: '发现菜单' })).toBeVisible();
      await layout(page);
      await activate(page, navigation.getByRole('link', { name: '热榜' }));
    } else {
      await expect(navigation.getByRole('link', { name: '游戏' })).toBeVisible();
      await expect(navigation.getByRole('link', { name: '热榜' })).toHaveAttribute(
        'aria-current',
        'page',
      );
    }
    const panorama = page.locator('[data-panorama="true"]');
    await expect(panorama).toHaveCSS(
      'background-image',
      mode === 'light' ? /day.webp/ : /night.webp/,
    );
    const card = page.getByRole('region', { name: '来源1榜单滚动区' });
    await scrollRegion(page, card, mobile(page));
    await expect.poll(() => card.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await activate(page, button(page, '技术'));
    await expect(card).toHaveCount(0);
    const before = calls;
    await activate(page, button(page, '切换主题'));
    const picker = page.getByRole('dialog', { name: '主题模式' });
    await activate(page, button(picker, '微信绿'));
    await expect(page.locator('html')).not.toHaveCSS('--tide-panorama', /webp/);
    await activate(page, button(picker, '鲸屿潮汐'));
    await activate(page, button(picker, '关闭主题弹窗'));
    await expect(button(page, '技术')).toHaveAttribute('aria-pressed', 'true');
    expect(calls).toBe(before);
    await activate(page, button(page, '热榜来源：全部热榜'));
    const sourcesDialog = page.getByRole('dialog', { name: '选择热榜来源' });
    await checkScroll(page, sourcesDialog.getByRole('region', { name: '可选热榜来源' }));
    const search = sourcesDialog.getByRole('textbox');
    await search.fill('无结果');
    await expect(sourcesDialog).toContainText('没有匹配的来源');
    await search.fill('来源7');
    await activate(page, button(sourcesDialog, '来源7'));
    await expect(button(page, '热榜来源：来源7')).toBeFocused();
    await expect(button(page, '发送')).toBeDisabled();
    await layout(page);
    await activate(page, button(page, '返回全部热榜'));
    await expect(card).toBeVisible();
    await page.route('**/skins/whale-bay/*.webp', (route) => route.abort());
    await page.reload();
    await activate(page, button(page, '查看来源1消息'));
    await expect(page.getByRole('region', { name: '来源1消息' })).toBeVisible();
  });
  test(`whale bay ${mode}: live chat survives all shells`, async ({ page }) => {
    const chat = await setupChatMenu(page, 'whale-bay', mode);
    const draft = page.getByRole('textbox', { name: '消息草稿' });
    await draft.fill('保留草稿');
    chat.push('1', '来自海面的消息');
    chat.push('2', '来自小岛的回复', true);
    const incoming = page.locator('[data-message-id="1"]').getByRole('group');
    const outgoing = page.locator('[data-message-id="2"]').getByRole('group');
    const colors = getSkinTokens('whale-bay', mode);
    await expect(incoming).toHaveText('来自海面的消息');
    await expect(outgoing).toHaveText('来自小岛的回复');
    await expect(incoming).toHaveCSS('background-color', rgb(colors['--color-message-incoming']));
    await expect(outgoing).toHaveCSS('background-color', rgb(colors['--color-message-outgoing']));
    await expect(incoming).toBeInViewport({ ratio: 1 });
    await expect(outgoing).toBeInViewport({ ratio: 1 });
    if (process.env.WHALE_CAPTURE) {
      await page.evaluate(async () => {
        await document.fonts.ready;
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      await page.screenshot({ path: test.info().outputPath('chat.png'), animations: 'disabled' });
    }
    const before = chat.stats();
    const viewport = page.viewportSize()!;
    if (mobile(page)) await page.setViewportSize({ width: 1280, height: 900 });
    const trigger = button(page, '切换主题');
    const dialog = page.getByRole('dialog', { name: '主题模式' });
    await activate(page, trigger);
    await activate(page, button(dialog, mode === 'dark' ? '明亮模式' : '暗夜模式'));
    await expect(page.locator('html')).toHaveAttribute('data-skin', 'whale-bay');
    await activate(page, button(dialog, mode === 'dark' ? '暗夜模式' : '明亮模式'));
    await activate(page, button(dialog, '关闭'));
    await expect(draft).toHaveText('保留草稿');
    for (const skin of builtinSkins) {
      await activate(page, trigger);
      await activate(page, button(dialog, skin.name));
      await activate(page, button(dialog, '关闭'));
      await expect(trigger).toBeFocused();
      if (viewport.width <= 760) {
        await page.setViewportSize(viewport);
        await expect(button(page, '消息通知')).toBeInViewport();
        await expect(trigger).toHaveCount(0);
      }
      await expect(draft).toHaveText('保留草稿');
      await expect(incoming).toBeInViewport();
      await expect(outgoing).toBeInViewport();
      await layout(page);
      expect(chat.stats().connections).toBe(before.connections);
      expect(chat.stats().historyRequests).toBe(before.historyRequests);
      if (mobile(page)) await page.setViewportSize({ width: 1280, height: 900 });
    }
  });
}
