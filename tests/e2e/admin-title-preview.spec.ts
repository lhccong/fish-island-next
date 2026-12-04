import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupAdmin } from './admin-fixture';

const artworkUrl = 'https://titles.test/synthetic.svg';
const artwork =
  '<svg xmlns="http://www.w3.org/2000/svg" width="720" height="140"><rect width="720" height="140" rx="70" fill="#315bd6"/><text x="90" y="100" fill="white" font-size="90">合成徽章</text></svg>';
const records = [
  { titleId: '1', name: '天使投资人', titleImg: '/assets/chat-titles/title-1.svg' },
  { titleId: '31', name: '闪耀永恒岛民', titleImg: artworkUrl },
  { titleId: '46', name: '失效称号', titleImg: 'https://titles.test/missing.svg' },
  { titleId: '47', name: '文字称号', titleImg: '' },
];

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: title list shows the configured artwork inline`, async ({
      page,
      isMobile,
    }, info) => {
      await setupAdmin(page, skin.id, mode);
      let releaseList!: () => void;
      const pendingList = new Promise<void>((resolve) => {
        releaseList = resolve;
      });
      let releaseArtwork!: () => void;
      const pendingArtwork = new Promise<void>((resolve) => {
        releaseArtwork = resolve;
      });
      let phase: 'ready' | 'empty' | 'failed' = 'ready';
      await page.route('**/api/user/title/list/page', async (route) => {
        await pendingList;
        if (phase === 'failed') return route.fulfill({ status: 503, json: {} });
        const items = phase === 'empty' ? [] : records;
        return route.fulfill({ json: { code: 0, data: { records: items, total: items.length } } });
      });
      await page.route(artworkUrl, async (route) => {
        await pendingArtwork;
        await route.fulfill({ contentType: 'image/svg+xml', body: artwork });
      });
      await page.route('https://titles.test/missing.svg', (route) => route.abort());

      await page.goto('/admin/title', { waitUntil: 'domcontentloaded' });
      const table = page.getByRole('table', { name: '管理记录' });
      await expect(table.getByText('正在加载管理列表…')).toBeVisible();
      releaseList();
      const local = table.getByRole('row', { name: '记录 1', exact: true });
      const remote = table.getByRole('row', { name: '记录 31', exact: true });
      const failed = table.getByRole('row', { name: '记录 46', exact: true });
      const text = table.getByRole('row', { name: '记录 47', exact: true });
      await expect(local.getByRole('img', { name: '天使投资人' })).toBeVisible();
      await expect(remote.getByText('闪耀永恒岛民', { exact: true })).toBeVisible();
      await expect(remote.getByText('加载称号…')).toBeVisible();
      releaseArtwork();
      await expect(remote.getByText('加载称号…')).toHaveCount(0);
      const badge = remote.locator('[data-title-source="image"]');
      await expect(badge.getByRole('img', { name: '闪耀永恒岛民' })).toBeVisible();
      const size = (await badge.boundingBox())!;
      expect(size.width).toBeCloseTo(72, 1);
      expect(size.height).toBe(14);
      await expect(failed.getByText('图片不可用')).toBeVisible();
      await expect(text.getByText('文字称号')).toBeVisible();
      await expect(text.locator('[data-title-source]')).toHaveCount(0);
      expect(
        await page
          .getByRole('region', { name: '管理表格横向滚动区' })
          .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      ).toBe(true);
      if (skin.id === 'moyu-island')
        await remote.screenshot({ path: info.outputPath('preview.png') });

      const refresh = page.getByRole('button', { name: '刷新', exact: true });
      const press = (target: typeof refresh) => (isMobile ? target.tap() : target.click());
      phase = 'empty';
      await press(refresh);
      await expect(table.getByText('暂无记录，可调整筛选条件或新建记录')).toBeVisible();
      phase = 'failed';
      await press(refresh);
      await expect(table.getByRole('alert')).toBeVisible();
      phase = 'ready';
      await press(table.getByRole('button', { name: '重试', exact: true }));
      await expect(remote.getByRole('img', { name: '闪耀永恒岛民' })).toBeVisible();
    });
  }
