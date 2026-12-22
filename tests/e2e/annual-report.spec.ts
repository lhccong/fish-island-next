import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { scrollRegion } from './account-menu-layout';
import { checkLayout, checkPersona, checkPoster, host, quiet } from './annual-poster';
import { checkMoment, report } from './annual-moment';
import { checkGenerating, checkReportAccess, mockGeneration } from './annual-generation';
import { checkIsland, checkLongIsland } from './annual-island';
import { checkLetter } from './annual-letter';

async function swipe(page: Page, region: Locator) {
  const box = (await region.boundingBox())!;
  const cdp = await page.context().newCDPSession(page);
  const y = box.y + box.height / 2;
  const x = box.x + box.width * 0.8;
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
  for (let i = 1; i <= 5; i++)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchMove',
      touchPoints: [{ x: x - i * 32, y }],
    });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test('年终总结 ' + skin.id + ' ' + mode, async ({ page }, info) => {
      test.setTimeout(90000);
      const mobile = page.viewportSize()!.width < 760;
      const press = (item: Locator) => (mobile ? item.tap() : item.click());
      await page.addInitScript(
        ({ skin, mode }) => {
          localStorage.setItem('fish-island:skin', skin);
          localStorage.setItem('fish-island:color-mode', mode);
          for (const base of [location.origin, 'https://api.yucoder.cn'])
            sessionStorage.setItem(
              'fish-island-next.session:' + encodeURIComponent(base),
              JSON.stringify({ tokenName: 'synthetic-session', tokenValue: 'synthetic' }),
            );
        },
        { skin: skin.id, mode },
      );
      await page.routeWebSocket(/\/ws\//, (socket) => socket.onMessage(() => {}));
      await page.route('**/api/**', (route) => route.fulfill({ json: { code: 0, data: [] } }));
      const { calls, fail, save } = await mockGeneration(page);
      await checkReportAccess(page, mobile, mode, info);
      expect(calls).toEqual({ reads: 0, posts: 0 });
      const account = page.getByRole('button', { name: '用户菜单', exact: true });
      const open = async () => {
        await press(account);
        await press(page.getByRole('menuitem', { name: '年终总结' }));
        await expect(dialog).toBeVisible({ timeout: 20000 });
      };
      const dialog = page.getByRole('dialog', { name: '年终总结' });
      const action = (name: string) => dialog.getByRole('button', { name, exact: true });
      const region = dialog.getByRole('region', { name: '年终总结正文' });
      const switchAppearance = async () => {
        await page.evaluate(async () => {
          const path = '/src/features/appearance/index.ts';
          const { useAppearanceStore } = await import(path);
          const store = useAppearanceStore.getState();
          store.setSkinId(store.skinId === 'wechat' ? 'wps' : 'wechat');
          store.setColorMode(store.colorMode === 'dark' ? 'light' : 'dark');
        });
        await expect(page.locator('html')).toHaveAttribute(
          'data-color-mode',
          mode === 'dark' ? 'light' : 'dark',
        );
      };
      const restoreAppearance = async () => {
        await page.evaluate(
          async ({ skin, mode }) => {
            const path = '/src/features/appearance/index.ts';
            const { useAppearanceStore } = await import(path);
            const store = useAppearanceStore.getState();
            store.setSkinId(skin);
            store.setColorMode(mode);
          },
          { skin: skin.id, mode },
        );
      };
      const capture = async (label: string) => {
        if (process.env.ANNUAL_CAPTURE)
          await dialog.screenshot({
            path: info.outputPath(label + '.png'),
            animations: 'disabled',
          });
      };
      await open();
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await expect(dialog.getByRole('alert')).toContainText('读取');
      await checkLayout(dialog, mobile);
      await press(action('重新查询'));
      const generate = action('生成我的年终总结');
      await expect(generate).toBeVisible();
      await page.mouse.move(0, 0);
      await expect(generate).toHaveCSS('background-color', 'rgb(246, 188, 121)');
      await expect(region.locator('svg image')).toHaveAttribute(
        'href',
        '/pwa/app-192.png?v=moyudao-4',
      );
      await expect(region).toContainText('只能生成一次');
      await expect(region).toContainText('赞助金额从上岛那天算起');
      await checkLayout(dialog, mobile);
      expect(calls.posts).toBe(0);
      expect((await generate.boundingBox())!.height).toBe(mobile ? 44 : 32);
      await capture('intro');
      if (!mobile) {
        await generate.hover();
        await expect(generate).toHaveCSS(
          'background-color',
          mode === 'dark' ? 'rgb(255, 205, 142)' : 'rgb(255, 171, 85)',
        );
        await generate.focus();
        await page.keyboard.press('Enter');
      } else await generate.tap();
      await expect(generate).toHaveCount(0);
      await switchAppearance();
      await expect(region.getByRole('status')).toContainText('正在生成');
      await restoreAppearance();
      await capture('generating');
      await checkGenerating(page, dialog, mobile);
      await expect(account).toBeFocused();
      await open();
      await expect(dialog.getByRole('status')).toContainText('正在生成');
      expect(calls).toEqual({ reads: 2, posts: 1 });
      fail();
      await expect(dialog.getByRole('alert')).toContainText('确认生成结果');
      await press(action('重新查询'));
      await press(generate);
      await press(action('稍后再看'));
      await expect(account).toBeFocused();
      const response = page.waitForResponse(/annual-report\?year=2026/);
      save();
      expect(await (await response).finished()).toBeNull();
      await expect(dialog).toHaveCount(0);
      await open();
      await expect(region).toContainText('合成短句');
      await expect(region).toContainText('12,680');
      await expect(region.locator('dt')).toHaveText(['最晚冒泡', '初次上岛']);
      await expect(region.locator('time')).toHaveText([
        '2026.01.12 02:40:31',
        '2023.03.15 09:08:07',
      ]);
      await expect(region.locator('strong')).toHaveCSS(
        'color',
        mode === 'dark' ? 'rgb(255, 179, 109)' : 'rgb(167, 65, 11)',
      );
      await expect(action('回看')).toBeDisabled();
      await checkLayout(dialog, mobile);
      await capture('chat');
      if (mobile) await swipe(page, region);
      else {
        await region.focus();
        await page.keyboard.press('ArrowRight');
      }
      await checkMoment(page, dialog, mobile, capture);
      await press(action('红包与心意'));
      await expect(region).toContainText('17,865');
      await checkLayout(dialog, mobile);
      await press(action('回看'));
      await expect(region).toContainText(report.topMoment.title);
      await press(action('红包与心意'));
      await press(action('农场来客'));
      await expect(region).toContainText('纸船');
      await expect(region).toContainText('萝卜');
      await checkLayout(dialog, mobile);
      await capture('farm');
      await press(action('伙伴冒险'));
      await expect(region).toContainText('48');
      await checkLayout(dialog, mobile);
      await press(action('积分日历'));
      await expect(region).toContainText('15,000');
      await expect(region).toContainText('9,600');
      await checkLayout(dialog, mobile);
      await press(action('我的称号'));
      await expect(region).toContainText('上岛以来，你一共赞助了 12.30 元');
      await checkLayout(dialog, mobile);
      await region.focus();
      const bar = dialog.locator('[data-orientation=vertical]');
      if (mobile) await expect(bar).toBeHidden();
      else await expect(bar).toHaveCSS('opacity', '1');
      await scrollRegion(page, region, mobile);
      await expect.poll(() => region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await region.focus();
      await page.keyboard.press('End');
      await expect
        .poll(() =>
          region.evaluate((el) => Math.abs(el.scrollHeight - el.clientHeight - el.scrollTop)),
        )
        .toBeLessThan(2);
      await capture('end');
      const requests = calls.reads + calls.posts;
      await switchAppearance();
      await expect(region).toContainText('合成称号95');
      expect(await region.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
      await restoreAppearance();
      expect(calls.reads + calls.posts).toBe(requests);
      await checkIsland(dialog, mobile, capture);
      await checkLetter(page, dialog, mobile, capture, switchAppearance, restoreAppearance);
      await checkPersona(dialog, mobile, host);
      await capture('persona');
      await checkPoster(page, action('生成海报'), mobile, info);
      await expect(region).toContainText(host.reason);
      await press(action('回看'));
      await expect(region.getByRole('heading')).toHaveText('岛主给岛民的一封信');
      await press(action('回看'));
      await expect(region).toContainText('累计赞助王');
      await press(action('回看'));
      await expect(region).toContainText('合成称号95');
      await press(action('全岛之最'));
      await press(action('岛主来信'));
      await checkPersona(dialog, mobile, host);
      expect(calls.reads + calls.posts).toBe(requests);
      await press(action('再读一遍'));
      await expect(region).toContainText('合成短句');
      expect(await region.evaluate((el) => el.scrollTop)).toBe(0);
      await page.keyboard.press('Escape');
      await expect(account).toBeFocused();
      await open();
      await expect(region).toContainText('合成短句');
      await expect(generate).toHaveCount(0);
      await press(action('关闭年终总结'));
      await expect(dialog).toHaveCount(0);
      await expect(account).toBeFocused();
      expect(calls.posts).toBe(2);
      expect(calls.reads).toBe(5);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.reload();
      await page.route('**/api/user/annual-report', (route) =>
        route.fulfill({
          json: {
            code: 0,
            data: {
              year: 2026,
              report: {
                ...report,
                persona: quiet,
                island: { asOf: report.generatedAt, records: [] },
                chat: {
                  messages: 0,
                  phrase: null,
                  repetitions: 0,
                  packetsSent: 0,
                  latestSpeechAt: null,
                },
                topThief: null,
                topOwner: null,
                mostLostCrop: null,
                mostStolenCrop: null,
                towerFloor: 0,
                moments: 0,
                topMoment: null,
                tipsSent: 0,
                tipsReceived: 0,
                packetsReceived: 0,
                packetPoints: 0,
                forgeFailures: null,
                equipmentDraws: 0,
                earned: null,
                spent: null,
                titles: [],
                sponsorship: 0,
              },
            },
          },
        }),
      );
      await open();
      await expect(region).toContainText('静静听海');
      await expect(region.locator('time')).toHaveText('2023.03.15 09:08:07');
      await expect(region.locator('dt')).toHaveText('初次上岛');
      await expect(region.locator('strong')).toHaveCSS('animation-name', 'none');
      await press(action('鱼小圈'));
      await expect(region).toContainText('今年还没发过动态');
      await expect(region.locator('figure')).toHaveCount(0);
      await checkLayout(dialog, mobile);
      await capture('empty-moment');
      await press(action('红包与心意'));
      await press(action('农场来客'));
      await expect(region).toContainText('没人偷走');
      await press(action('伙伴冒险'));
      await expect(region).toContainText('无法核实');
      await press(action('积分日历'));
      await expect(region).toContainText('没有积分消费');
      await press(action('我的称号'));
      await expect(region).toContainText('上岛以来，你一共赞助了 0.00 元');
      await checkLayout(dialog, mobile);
      await press(action('全岛之最'));
      await expect(region).toContainText('今年还没有全岛纪录');
      await checkLayout(dialog, mobile);
      await press(action('岛主来信'));
      await expect(region).toContainText('亲爱的' + report.nickname + '：');
      await checkLayout(dialog, mobile);
      await checkPersona(dialog, mobile, quiet);
      await capture('quiet');
      await checkPoster(page, action('生成海报'), mobile, info, true);
      await press(action('关闭年终总结'));
      await checkLongIsland(page, dialog, mobile, report, open);
    });
  }
