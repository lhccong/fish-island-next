import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';

test.setTimeout(120_000);
const artworkUrl = 'https://titles.test/synthetic.svg';
const artwork =
  '<svg xmlns="http://www.w3.org/2000/svg" width="112" height="20"><rect width="112" height="20" rx="4" fill="#315bd6"/><text x="8" y="14" fill="white" font-size="12">海风旅人</text></svg>';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: admin configures the title used by chat and profile cards`, async ({
      page,
      isMobile,
    }, info) => {
      const state = await setupAdmin(page, skin.id, mode);
      const press = (locator: Locator) => (isMobile ? locator.tap() : locator.click());
      let catalogStatus: 'ready' | 'failed' | 'empty' = 'ready';
      let catalogReads = 0;
      let pictureRequests = 0;
      let artworkFailed = false;
      let releaseArtwork!: () => void;
      const pendingArtwork = new Promise<void>((resolve) => {
        releaseArtwork = resolve;
      });
      await page.route('**/api/user/title/catalog', (route) => {
        catalogReads++;
        expect(route.request().headers()['test-session']).toBeUndefined();
        return catalogStatus === 'failed'
          ? route.fulfill({ status: 503, json: {} })
          : route.fulfill({
              json: { code: 0, data: catalogStatus === 'empty' ? [] : [state.title] },
            });
      });
      await page.route(artworkUrl, async (route) => {
        pictureRequests++;
        await pendingArtwork;
        if (artworkFailed) await route.abort();
        else await route.fulfill({ contentType: 'image/svg+xml', body: artwork });
      });
      await page.route('https://oss.yucoder.cn/moyu/title/30.png', (route) =>
        route.fulfill({ contentType: 'image/svg+xml', body: artwork }),
      );
      const sender = { id: '456', name: '合成岛友', titleId: '30' };
      await page.route('**/api/chat/message/page/vo', (route) =>
        route.fulfill({
          json: {
            code: 0,
            data: {
              records: [
                {
                  messageWrapper: {
                    message: {
                      id: '20',
                      sender,
                      content: '合成称号消息',
                      timestamp: 1794441600000,
                    },
                  },
                },
              ],
            },
          },
        }),
      );
      await page.route('**/api/user/get/vo?*', (route) =>
        route.fulfill({ json: { code: 0, data: { ...sender, userName: sender.name } } }),
      );
      await page.route('**/api/follow/is-following?*', (route) =>
        route.fulfill({ json: { code: 0, data: false } }),
      );

      state.phase = 'error';
      state.delay = 350;
      await page.goto('/admin/title', { waitUntil: 'domcontentloaded' });
      await expect(page.getByText('正在加载管理列表…')).toBeVisible();
      await expect(page.getByRole('alert')).toBeVisible();
      state.phase = 'empty';
      await press(page.getByRole('button', { name: '重试', exact: true }));
      await expect(page.getByText('暂无记录，可调整筛选条件或新建记录')).toBeVisible();
      state.phase = 'success';
      await press(page.getByRole('button', { name: '刷新', exact: true }));
      const edit = page.getByRole('button', { name: '修改', exact: true });
      await press(edit);
      const dialog = page.getByRole('dialog', { name: '修改称号' });
      const name = dialog.getByRole('textbox', { name: '称号名称', exact: true });
      const image = dialog.getByRole('textbox', { name: '称号图片地址（选填）' });
      const save = dialog.getByRole('button', { name: '保存', exact: true });
      await name.fill('海风旅人');
      await image.fill(artworkUrl);
      await expect(image).toBeFocused();
      expect((await image.boundingBox())!.y).toBeGreaterThan((await name.boundingBox())!.y);
      expect((await image.boundingBox())!.height).toBeGreaterThanOrEqual(isMobile ? 44 : 36);
      expect((await save.boundingBox())!.height).toBe(isMobile ? 44 : 32);
      const formViewport = page.viewportSize()!;
      const form = dialog.getByRole('region');
      await page.setViewportSize({ width: formViewport.width, height: 248 });
      await expect.poll(() => form.evaluate((el) => el.scrollHeight > el.clientHeight)).toBe(true);
      expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      expect(await form.evaluate((el) => parseFloat(getComputedStyle(el).paddingInlineEnd))).toBe(
        isMobile ? 20 : 24,
      );
      const scrollbar = dialog.locator('[data-orientation="vertical"]');
      if (isMobile) await expect(scrollbar).toHaveCSS('visibility', 'hidden');
      else {
        await form.hover();
        await expect(scrollbar).toHaveCSS('opacity', '1');
      }
      await form.focus();
      await page.keyboard.press('End');
      await expect
        .poll(() => form.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 1))
        .toBe(true);
      await image.focus();
      await expect(image).toBeInViewport();
      await name.focus();
      await expect(name).toBeInViewport();
      await expect(save).toBeInViewport();
      await page.setViewportSize(formViewport);
      if (skin.id === 'moyu-island')
        await dialog.screenshot({ path: info.outputPath('title-editor.png') });
      let releaseSave!: () => void;
      state.titleSaveGate = new Promise<void>((resolve) => {
        releaseSave = resolve;
      });
      state.mutationFail = true;
      await press(save);
      await expect(dialog.getByText('正在提交…')).toBeVisible();
      await expect(image).toBeDisabled();
      releaseSave();
      await expect(dialog.getByRole('alert')).toContainText('合成操作失败');
      await expect(image).toHaveValue(artworkUrl);
      state.mutationFail = false;
      await press(save);
      await expect(dialog).toHaveCount(0);
      await expect(page.getByText('海风旅人', { exact: true })).toBeVisible();
      await press(edit);
      await expect(image).toHaveValue(artworkUrl);
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(edit).toBeFocused();

      const openChat = () => page.goto('/chat', { waitUntil: 'domcontentloaded' });
      await openChat();
      const row = page.locator('[data-message-id="20"]');
      const author = row.getByRole('button', { name: '查看合成岛友的用户卡片' });
      const card = page.getByRole('dialog', { name: '用户卡片' });
      const badgeList = card.getByRole('list', { name: '称号' });
      const close = card.getByRole('button', { name: '关闭用户卡片' });
      await press(author);
      await expect(badgeList.getByText('加载称号…')).toBeVisible();
      await expect.poll(() => pictureRequests).toBeGreaterThan(0);
      releaseArtwork();
      await expect(badgeList.getByText('加载称号…')).toHaveCount(0);
      await expect(badgeList.getByRole('img', { name: '海风旅人' })).toBeVisible();
      expect(await card.evaluate((el) => el.scrollWidth <= el.clientWidth + 1)).toBe(true);
      if (skin.id === 'moyu-island')
        await card.screenshot({ path: info.outputPath('configured-title.png') });
      await press(close);
      await expect(author).toBeFocused();
      await expect(row.getByRole('img', { name: '海风旅人' })).toHaveCount(
        skin.id === 'wps' ? 0 : 1,
      );
      expect(catalogReads).toBe(2);

      const viewport = page.viewportSize()!;
      const draft = page.getByRole('textbox', { name: '消息草稿' });
      await draft.fill('合成草稿');
      if (isMobile) await page.setViewportSize({ width: 1280, height: 900 });
      await page.getByRole('button', { name: '切换主题', exact: true }).click();
      const themes = page.getByRole('dialog', { name: '主题模式' });
      await themes
        .getByRole('button', { name: mode === 'light' ? '暗夜模式' : '明亮模式', exact: true })
        .click();
      await themes
        .getByRole('button', {
          name: builtinSkins.find((candidate) => candidate.id !== skin.id)!.name,
          exact: true,
        })
        .click();
      await themes.getByRole('button', { name: '关闭主题弹窗' }).click();
      if (isMobile) await page.setViewportSize(viewport);
      await expect(draft).toHaveText('合成草稿');
      expect(catalogReads).toBe(2);

      artworkFailed = true;
      await openChat();
      await press(author);
      await expect(badgeList.getByText('海风旅人', { exact: true })).toBeVisible();
      await press(close);

      await page.goto('/admin/title', { waitUntil: 'domcontentloaded' });
      await press(edit);
      await image.clear();
      await name.fill('改名后的海风旅人');
      await press(save);
      await expect(dialog).toHaveCount(0);
      expect(state.title.titleImg).toBe('');
      await openChat();
      await press(author);
      await expect(badgeList.getByText('改名后的海风旅人', { exact: true })).toBeVisible();
      await expect(badgeList.getByRole('img')).toHaveCount(0);
      await press(close);

      catalogStatus = 'empty';
      await openChat();
      await press(author);
      await expect(badgeList.getByText('称号未收录', { exact: true })).toBeVisible();
      await press(close);

      catalogStatus = 'failed';
      await openChat();
      await press(author);
      await expect(badgeList.getByRole('img', { name: '果盘专属' })).toBeVisible();
      await press(close);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      );
    });
  }
}
