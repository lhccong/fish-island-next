import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { forumFixture } from './forum-fixture';
import { assertArea } from './sign-in-layout';

const content = [
  '从岛上的观景台出发，沿海岸走到灯塔。下面是这次散步记下的路线和停留点。',
  '\uFFFC\n\uFFFC',
  '下雨时可以在木屋里停一停，等天气变好再沿着海岸出发。',
  '![海岸示意](https://forum.test/coast.svg)',
  '## 去灯塔的路线',
  '1. 从观景台沿着步道向东走。\n2. 经过木屋之后沿着石阶上坡。',
  '### 关于路标',
  `> [https://example.com/${'coast'.repeat(30)}](https://example.com)`,
  '```text\nUnicode 编码示例 \uFFFC\n```',
  '| 地点 | 方向 |\n| --- | --- |\n| 灯塔 | 向东 |',
].join('\n\n');

for (const width of [1440, 375, 390]) {
  const mobile = width < 760;
  test.describe(`详情 ${width}px`, () => {
    test.describe.configure({ timeout: 60000 });
    test.use({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile });
    for (const skin of builtinSkins) {
      for (const mode of ['light', 'dark']) {
        test(`${skin.id} ${mode} 正文、目录和互动`, async ({ page }, info) => {
          await forumFixture(page, skin.id, mode);
          let detailState = 'error';
          let commentState = 'error';
          let requests = 0;
          const detailLoading = Promise.withResolvers<void>();
          const commentsLoading = Promise.withResolvers<void>();
          await page.route('**/api/post/get/vo?*', async (route) => {
            requests++;
            await detailLoading.promise;
            await route.fulfill({
              json:
                detailState === 'error'
                  ? { code: 50000, message: '帖子读取失败' }
                  : {
                      code: 0,
                      data: {
                        id: '1',
                        user: { id: '17', userName: '散步的岛友' },
                        title: '沿着岛上的海岸，去看灯塔',
                        content: detailState === 'empty' ? '\uFFFC' : content,
                        tagList: ['岛上散步'],
                        createTime: '2026-11-15 12:00:00',
                        thumbNum: 12,
                        favourNum: 3,
                        viewNum: 589,
                      },
                    },
            });
          });
          await page.route('**/api/comment/list/tree', async (route) => {
            await commentsLoading.promise;
            await route.fulfill({
              json:
                commentState === 'error'
                  ? { code: 50000, message: '评论读取失败' }
                  : { code: 0, data: { total: '0', records: [] } },
            });
          });
          let imageReady = false;
          await page.route('https://forum.test/coast.svg', (route) =>
            route.fulfill(
              imageReady
                ? {
                    contentType: 'image/svg+xml',
                    body: '<svg xmlns="http://www.w3.org/2000/svg" width="960" height="480" viewBox="0 0 960 480"><rect width="960" height="480" fill="#a9c6ca"/><path fill="#527b86" d="M0 250Q220 310 480 220T960 260V480H0Z"/><path fill="#e5d9b8" d="M0 400Q220 290 510 360T960 320V480H0Z"/></svg>',
                  }
                : { status: 404, headers: { 'cache-control': 'no-store' }, body: '' },
            ),
          );
          const activate = async (control: ReturnType<typeof page.getByRole>) => {
            if (mobile) await control.tap();
            else await control.press('Enter');
          };

          await page.goto('/post/1');
          await expect(page.getByRole('status').filter({ hasText: '正在加载帖子…' })).toBeVisible({
            timeout: 15000,
          });
          detailLoading.resolve();
          await expect(page.getByRole('alert')).toContainText('帖子读取失败');
          detailState = 'ready';
          await activate(page.getByRole('button', { name: '重试帖子' }));
          const scroll = page.getByRole('region', { name: '帖子详情' });
          const article = scroll.getByRole('article');
          const top = page.getByRole('button', { name: '回到顶部', exact: true });
          const comments = scroll.getByRole('region', { name: '帖子评论' });
          const rail = scroll.getByRole('group', { name: '帖子互动' });
          const retryImage = article.getByRole('button', { name: '重新加载图片' });
          await expect(article.getByRole('heading', { level: 1 })).toContainText('去看灯塔');
          await expect(comments.getByText('正在加载评论…')).toBeVisible();
          commentsLoading.resolve();
          await expect(retryImage).toBeVisible();
          imageReady = true;
          await activate(retryImage);
          const image = article.getByRole('button', { name: '查看图片：海岸示意' });
          await expect(image).toBeVisible();
          const prose = await article.locator('p').allTextContents();
          expect(prose.join('')).not.toContain('\uFFFC');
          await expect(article.locator('pre')).toContainText('\uFFFC');
          await assertArea(scroll, mobile);
          await scroll.evaluate((element) => element.scrollTo(0, 0));
          await expect(top).toBeHidden();
          await page.screenshot({ path: info.outputPath('detail.png'), scale: 'css' });

          const outline = scroll.getByRole('navigation', { name: '正文目录' });
          const aside = scroll.getByRole('complementary', { name: '作者与目录' });
          if (mobile) {
            await expect(aside).toBeHidden();
            const expand = article.locator('summary');
            await expect(outline).toBeHidden();
            await activate(expand);
            await expect((await expand.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          } else {
            await expect(aside).toBeVisible();
            expect((await rail.boundingBox())!.x).toBeLessThan((await article.boundingBox())!.x);
            expect((await aside.boundingBox())!.x).toBeGreaterThan(
              (await article.boundingBox())!.x,
            );
          }
          const requestsBeforeJump = requests;
          await activate(outline.getByRole('link', { name: '去灯塔的路线' }));
          await expect(article.getByRole('heading', { name: '去灯塔的路线' })).toBeFocused();
          expect(await scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
          expect(requests).toBe(requestsBeforeJump);

          await activate(image);
          const preview = page.getByRole('dialog', { name: '图片预览' });
          await expect(preview).toBeVisible();
          if (mobile) await activate(preview.getByRole('button', { name: '关闭图片预览' }));
          else await page.keyboard.press('Escape');
          await expect(preview).toHaveCount(0);
          await expect(image).toBeFocused();

          const like = rail.getByRole('button', { name: '点赞 12' });
          if (!mobile) await like.hover();
          await expect((await like.boundingBox())!.height).toBeGreaterThanOrEqual(44);
          await activate(like);
          await expect(rail.getByRole('button', { name: '已赞 13' })).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          await activate(rail.getByRole('button', { name: '收藏 3' }));
          await expect(rail.getByRole('button', { name: '已收藏 4' })).toHaveAttribute(
            'aria-pressed',
            'true',
          );
          await activate(rail.getByRole('button', { name: /查看评论/ }));
          await expect(comments.getByRole('heading', { name: '评论' })).toBeInViewport();
          await expect(comments.getByRole('alert')).toContainText('评论读取失败');
          await expect(comments.getByRole('button', { name: '发送评论' })).toBeDisabled();
          commentState = 'empty';
          await activate(comments.getByRole('button', { name: '重试评论' }));
          await expect(comments.getByText(/暂无评论/)).toBeVisible();
          await expect(top).toBeInViewport();
          const topBox = (await top.boundingBox())!;
          expect(topBox.width).toBe(44);
          expect(topBox.height).toBe(44);
          await activate(top);
          await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBe(0);
          await expect(scroll).toBeFocused();
          await expect(top).toBeHidden();

          detailState = 'empty';
          await page.goto('/post/1');
          await expect(scroll.getByText('暂无正文')).toBeVisible();
          await expect(outline).toHaveCount(0);
          await activate(scroll.getByRole('button', { name: '返回帖子列表' }));
          await expect(page).toHaveURL('/post');
        });
      }
    }
  });
}
