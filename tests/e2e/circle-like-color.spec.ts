import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { post } from './fish-circle-fixture';

test.setTimeout(60_000);

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: 鱼小圈点赞成功后显示红色`, async ({ page }, info) => {
      const mobile = page.viewportSize()!.width <= 760;
      const sidebar = !mobile && ['moyu-island', 'pixel-island'].includes(skin.id);
      const firstList = Promise.withResolvers<void>();
      const firstLike = Promise.withResolvers<void>();
      let empty = true;
      let liked = false;
      let rejectUnlike = true;
      try {
        await page.addInitScript(
          ({ id, mode }) => {
            localStorage.setItem('fish-island:skin', id);
            localStorage.setItem('fish-island:color-mode', mode);
            sessionStorage.setItem(
              'fish-island-next.session:https%3A%2F%2Fapi.yucoder.cn',
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic-value' }),
            );
          },
          { id: skin.id, mode },
        );
        if (sidebar) await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
        await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
        await page.route('**/api/user/get/login', (route) =>
          route.fulfill({ json: { code: 0, data: { id: '123', userName: '合成岛友' } } }),
        );
        await page.route('**/api/moments/list', async (route) => {
          await firstList.promise;
          return route.fulfill({
            json: { code: 0, data: { records: empty ? [] : [post], total: empty ? 0 : 1 } },
          });
        });
        await page.route('**/api/moments/like', async (route) => {
          if (!liked) await firstLike.promise;
          if (liked && rejectUnlike)
            return route.fulfill({ json: { code: 40000, message: '合成操作失败' } });
          liked = !liked;
          return route.fulfill({ json: { code: 0, data: liked } });
        });
        const activate = async (button: ReturnType<typeof page.getByRole>) => {
          if (mobile) await button.tap();
          else await button.click();
        };
        await page.goto(sidebar ? '/chat' : '/moments/fish-circle', {
          waitUntil: 'domcontentloaded',
        });
        const feed = sidebar
          ? page.getByRole('region', { name: '海岛鱼小圈', exact: true }).filter({ visible: true })
          : page.getByRole('main');
        await expect(
          feed.getByText(sidebar ? '正在加载动态…' : '正在加载鱼小圈…', { exact: true }),
        ).toBeVisible();
        firstList.resolve();
        await expect(feed.getByText('还没有动态，分享第一条摸鱼日常吧')).toBeVisible();
        empty = false;
        await activate(feed.getByRole('button', { name: '刷新动态', exact: true }));

        const card = feed.getByRole('article', { name: '合成岛友的动态', exact: true });
        const like = card.getByRole('button', { name: '点赞 0', exact: true });
        const unlike = card.getByRole('button', { name: '取消点赞 1', exact: true });
        const red = mode === 'light' ? 'rgb(195, 66, 63)' : 'rgb(255, 144, 155)';
        await expect(like.locator('svg')).toHaveCSS('fill', 'none');
        await expect(like).not.toHaveCSS('color', red);
        if (mobile) expect((await like.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await activate(like);
        await expect(like).toBeDisabled();
        await expect(like).toHaveAttribute('aria-pressed', 'false');
        firstLike.resolve();
        await expect(unlike).toBeEnabled();
        await expect(unlike).toHaveAttribute('aria-pressed', 'true');
        if (!mobile) {
          await page.mouse.move(0, 0);
          await expect(unlike).toHaveCSS('color', red);
          await unlike.hover();
        }
        await expect(unlike.locator('svg')).toHaveCSS('fill', red);
        await expect(unlike.locator('span')).toHaveCSS('color', red);
        if (skin.id === 'moyu-island')
          await unlike.screenshot({ path: info.outputPath('liked.png'), scale: 'css' });

        await activate(unlike);
        await expect(card.getByRole('alert')).toContainText('合成操作失败');
        await expect(unlike).toHaveCSS('color', red);
        rejectUnlike = false;
        await activate(unlike);
        await expect(like.locator('svg')).toHaveCSS('fill', 'none');
        await expect(like).toHaveAttribute('aria-pressed', 'false');
        await expect(like).not.toHaveCSS('color', red);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
          true,
        );
      } finally {
        firstList.resolve();
        firstLike.resolve();
      }
    });
  }
