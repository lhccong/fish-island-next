import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { forumFixture } from './forum-fixture';
import { assertArea } from './sign-in-layout';

const sdk = `
  class LatLng { constructor(lat, lng) { this.lat = lat; this.lng = lng; } }
  class MapView {
    constructor(host) {
      this.host = host;
      this.events = {};
      this.zoom = 4;
      const surface = document.createElement('button');
      surface.textContent = '测试地图坐标';
      surface.onclick = () => {
        this.center = new LatLng(39.9072414, 116.3913728);
        this.events.panend?.();
      };
      const sdkLayer = document.createElement('div');
      Object.assign(sdkLayer.style, { position: 'absolute', inset: '0', zIndex: '999' });
      sdkLayer.append(surface);
      host.append(sdkLayer);
      setTimeout(() => this.events.tilesloaded?.(), 10);
    }
    on(event, callback) { this.events[event] = callback; }
    off(event) { delete this.events[event]; }
    setCenter(point) {
      this.center = point;
      this.host.dataset.mapCenter = point.lat + ',' + point.lng;
    }
    getCenter() { return this.center; }
    setZoom(zoom) {
      this.zoom = zoom;
      this.host.dataset.mapZoom = String(zoom);
    }
    getZoom() { return this.zoom; }
    setMapStyleId() {}
    projectToContainer(point) {
      const width = this.host.clientWidth;
      return {x: width * (width < 600 ? 0.58 : 0.76) + (point.lng - 116.391373) * 65,
        y: this.host.clientHeight * 0.43 - (point.lat - 39.907241) * 8};
    }
    destroy() { this.host.replaceChildren(); }
  }
  window.TMap = { Map: MapView, LatLng };
  window.fishIslandTencentMapReady?.();
`;

for (const width of [1920, 375, 390]) {
  const mobile = width < 760;
  test.describe(`岛闻地图 ${width}px`, () => {
    test.use({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile });
    test.describe.configure({ timeout: 90000 });
    for (const skin of builtinSkins) {
      for (const mode of ['light', 'dark']) {
        test(`${skin.id} ${mode} 地区浏览与发布点位`, async ({ page }, info) => {
          const fixture = await forumFixture(page, skin.id, mode);
          fixture.located = true;
          let available = false;
          await page.route('**/api/post/map-service/ready', (route) =>
            route.fulfill({ status: available ? 204 : 503 }),
          );
          await page.route(/\/api\/post\/regions(?:\?|$)/, (route) =>
            route.fulfill({
              json: {
                code: 0,
                data: [
                  { regionCode: '110000', postCount: 11 },
                  { regionCode: '120000', postCount: 5 },
                ],
              },
            }),
          );
          await page.route('https://map.qq.com/api/gljs?*', (route) =>
            route.fulfill({ contentType: 'application/javascript', body: sdk }),
          );
          const activate = async (element: ReturnType<typeof page.getByRole>) => {
            if (mobile) await element.tap();
            else await element.click();
          };
          const classicDesktop = !mobile && skin.id === 'moyu-island';
          await page.goto(mobile ? '/discover' : classicDesktop ? '/' : '/moments/fish-circle');
          const navigation = page.getByRole('navigation', {
            name: classicDesktop ? '主要功能' : '发现菜单',
            exact: true,
          });
          await activate(navigation.getByRole('link', { name: '岛闻', exact: true }));
          await expect(page).toHaveURL('/post');
          await expect(page.getByRole('heading', { name: '岛闻地图', exact: true })).toBeVisible({
            timeout: 15000,
          });
          await expect(page.getByText('地图暂不可用，可以按地区浏览帖子。')).toBeVisible({
            timeout: 15000,
          });
          const list = page.getByRole('region', { name: '论坛帖子' });
          await expect(
            list.getByRole('heading', { name: '岛上的第 1 个话题', exact: true }),
          ).toBeVisible();
          if (mobile) {
            await activate(page.getByRole('button', { name: '收起列表' }));
            await expect(list).toBeHidden();
          }
          available = true;
          await activate(page.getByRole('button', { name: '重试地图' }));
          const region = page.getByRole('button', {
            name: '查看北京的 11 篇帖子',
            exact: true,
          });
          const nearby = page.getByRole('button', {
            name: '查看天津的 5 篇帖子',
            exact: true,
          });
          await expect(region).toBeVisible();
          await expect(region).toHaveText('11');
          const categoryFilters = page.getByRole('group', { name: '帖子分类筛选' });
          await activate(categoryFilters.getByRole('button', { name: '诡异杂谈' }));
          await expect.poll(() => fixture.query.category).toBe('oddities');
          await expect(categoryFilters.getByRole('button', { name: '诡异杂谈' })).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          await activate(categoryFilters.getByRole('button', { name: '生活琐事' }));
          await expect.poll(() => fixture.query.category).toBe('life');
          await activate(categoryFilters.getByRole('button', { name: '全部', exact: true }));
          await expect.poll(() => fixture.query.category).toBeUndefined();
          const collapse = page.getByRole('button', { name: '收起列表' });
          await activate(collapse);
          await expect(list).toBeHidden();
          const canvas = page.getByRole('region', { name: '岛闻地图' });
          const search = page.getByRole('textbox', { name: '搜索帖子' });
          const [mapBox, searchBox] = await Promise.all([
            canvas.boundingBox(),
            search.boundingBox(),
          ]);
          expect(searchBox!.x).toBeGreaterThan(mapBox!.x);
          expect(searchBox!.y).toBeGreaterThan(mapBox!.y);
          expect(mapBox!.height).toBeGreaterThan(550);
          if (classicDesktop) {
            expect(mapBox!.x).toBe(0);
            expect(mapBox!.width).toBe(width);
          }
          await expect(nearby).toBeVisible();
          const firstRegionResponse = Promise.withResolvers<void>();
          let waitForRegion = true;
          await page.route('**/api/post/list/page/vo', async (route) => {
            if (waitForRegion && route.request().postDataJSON().regionCode === '110000') {
              waitForRegion = false;
              await firstRegionResponse.promise;
            }
            await route.fallback();
          });
          if (mobile) await activate(region);
          else await region.press('Enter');
          await expect(list.getByText('正在加载帖子…')).toBeVisible();
          fixture.status = 'error';
          firstRegionResponse.resolve();
          await expect(list.getByRole('alert')).toContainText('帖子读取失败，请重试');
          fixture.status = 'ready';
          await activate(list.getByRole('button', { name: '重试帖子' }));
          await expect(canvas.locator('[data-map-center]')).toHaveAttribute(
            'data-map-center',
            '39.904,116.407',
          );
          await expect(canvas.locator('[data-map-zoom]')).toHaveAttribute('data-map-zoom', '7');
          await expect(region).toHaveAttribute('aria-current', 'true');
          await expect(nearby).toBeVisible();
          const regionFilter = list.getByRole('combobox', { name: '筛选地区' });
          await expect(regionFilter).toHaveText('全部地区');
          await expect.poll(() => fixture.query.regionCode).toBe('110000');
          await expect(page.getByRole('heading', { name: '北京帖子' })).toBeVisible();
          await expect(list.getByRole('heading', { name: '岛上的第 1 个话题' })).toBeVisible();
          if (skin.id === 'moyu-island')
            await page.screenshot({ path: info.outputPath('forum-regions.png'), scale: 'css' });

          fixture.status = 'empty';
          await activate(nearby);
          await expect(list.getByRole('heading', { name: '还没有帖子' })).toBeVisible();
          await expect(page.getByRole('heading', { name: '天津帖子' })).toBeVisible();
          await expect(nearby).toHaveAttribute('aria-current', 'true');
          await expect(region).toBeVisible();
          expect(fixture.query.regionCode).toBe('120000');
          expect(fixture.query.current).toBe(1);

          fixture.status = 'ready';
          await activate(regionFilter);
          await activate(page.getByRole('option', { name: '北京 · 11 篇', exact: true }));
          await expect.poll(() => fixture.query.regionCode).toBe('110000');
          await expect(page.getByRole('heading', { name: '北京帖子' })).toBeVisible();
          const marker = page.getByRole('button', {
            name: '预览帖子：岛上的第 1 个话题',
            exact: true,
          });
          await expect(marker).toBeVisible();
          await expect(list).toBeVisible();
          await activate(marker);
          const preview = page.getByRole('region', { name: '帖子预览', exact: true });
          await expect(preview.getByRole('heading', { name: '岛上的第 1 个话题' })).toBeVisible();
          const share = preview.getByRole('button', { name: '分享到聊天室', exact: true });
          await expect(share).toBeVisible();
          const shareBox = (await share.boundingBox())!;
          expect(shareBox.width).toBeGreaterThanOrEqual(44);
          expect(shareBox.height).toBeGreaterThanOrEqual(44);
          await expect(
            preview.getByText('这是一条用于验证论坛布局和真实交互的合成内容。'),
          ).toBeVisible();
          await expect(marker).toHaveAttribute('aria-current', 'true');
          expect((await preview.boundingBox())!.height).toBeLessThan(280);
          await expect(page).toHaveURL('/post');
          expect(fixture.detailReads).toBe(0);
          await page.screenshot({ path: info.outputPath('forum-map.png'), scale: 'css' });
          if (mobile) await activate(preview.getByRole('button', { name: '关闭帖子预览' }));
          else await page.keyboard.press('Escape');
          await expect(preview).toBeHidden();
          await expect(marker).toBeFocused();
          if (mobile) await activate(marker);
          else await marker.press('Enter');
          await activate(preview.getByRole('button', { name: '查看全文：岛上的第 1 个话题' }));
          await expect(page).toHaveURL('/post/1');
          await activate(page.getByRole('button', { name: '返回帖子列表' }));
          await expect(preview).toBeVisible();

          fixture.overlapping = true;
          await activate(categoryFilters.getByRole('button', { name: '生活琐事' }));
          await expect(preview).toBeHidden();
          const groupedMarker = page.getByRole('button', { name: '查看同一位置的 4 篇帖子' });
          await activate(groupedMarker);
          const grouped = page.getByRole('region', { name: '同一位置的帖子', exact: true });
          const groupScroll = grouped.getByRole('region', { name: '点位帖子' });
          await assertArea(groupScroll, mobile);
          const fourth = grouped.getByRole('button', { name: '查看全文：岛上的第 4 个话题' });
          await fourth.scrollIntoViewIfNeeded();
          expect(await groupScroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
          await activate(fourth);
          await expect(page).toHaveURL('/post/4');
          await activate(page.getByRole('button', { name: '返回帖子列表' }));
          await activate(grouped.getByRole('button', { name: '关闭帖子预览' }));

          const reset = page.getByRole('button', { name: '返回全部地区', exact: true });
          await activate(list.getByRole('button', { name: '闲聊', exact: true }));
          await search.fill('海岛');
          await activate(page.getByRole('button', { name: '搜索', exact: true }));
          await expect.poll(() => fixture.query.searchText).toBe('海岛');
          await activate(page.getByRole('button', { name: '收起列表' }));
          await expect(list).toBeHidden();
          const resetSize = (await reset.boundingBox())!;
          expect(Math.min(resetSize.width, resetSize.height)).toBeGreaterThanOrEqual(44);
          if (mobile) await activate(reset);
          else await reset.press('Enter');
          await expect.poll(() => fixture.query.regionCode).toBeUndefined();
          expect(fixture.query).toMatchObject({
            category: 'life',
            searchText: '海岛',
            tags: ['闲聊'],
          });
          await expect(canvas.locator('[data-map-center]')).toHaveAttribute(
            'data-map-center',
            '34.5,105',
          );
          await expect(canvas.locator('[data-map-zoom]')).toHaveAttribute(
            'data-map-zoom',
            mobile ? '3.8' : '4.6',
          );
          await expect(region).toBeVisible();
          await expect(reset).toBeHidden();
          await expect(list).toBeHidden();

          const launch = page.getByRole('button', { name: '发布帖子', exact: true });
          await activate(launch);
          const picker = page.getByRole('dialog', { name: '标记地点' });
          await expect(picker).toBeVisible();
          if (mobile) await activate(picker.getByRole('button', { name: '取消' }));
          else await page.keyboard.press('Escape');
          await expect(page).toHaveURL('/post');
          if (!mobile) await expect(launch).toBeFocused();
          await activate(launch);
          await activate(picker.getByRole('button', { name: '测试地图坐标' }));
          await expect(picker.getByText('39.907241, 116.391373')).toBeVisible();
          fixture.placeStatus = 'quota';
          await activate(picker.getByRole('button', { name: '确认位置' }));
          await expect(picker.getByRole('alert')).toContainText('地图地点服务今日配额已用完');
          await page.screenshot({ path: info.outputPath('forum-picker.png'), scale: 'css' });
          fixture.placeStatus = 'ready';
          await activate(picker.getByRole('button', { name: '确认位置' }));
          const form = page.getByRole('form', { name: '发布帖子' });
          await form.getByRole('textbox', { name: '标题', exact: true }).fill('精确点位测试');
          await form
            .getByRole('textbox', { name: '正文', exact: true })
            .fill('这里是用户主动选择的地标。');
          await activate(form.getByRole('combobox', { name: '帖子分类' }));
          await activate(page.getByRole('option', { name: '诡异杂谈', exact: true }));
          await activate(form.getByRole('button', { name: '发布帖子' }));
          await expect(page).toHaveURL('/post/12');
          expect(fixture.resolved).toEqual({ latitude: '39.907241', longitude: '116.391373' });
          expect(fixture.saved).toMatchObject({
            category: 'oddities',
            regionCode: '110000',
            latitude: 39.907241,
            longitude: 116.391373,
          });
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
          ).toBe(true);
        });
      }
    }
  });
}
