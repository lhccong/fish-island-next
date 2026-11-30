import { expect, test, type Locator, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { noOverflow, post as fixturePost, setup } from './fish-circle-fixture';
import { silentAudio } from './music-fixture';
import { musicViewports } from './music-viewports';

async function scrollResults(page: Page, viewport: Locator, touch: boolean) {
  const box = await viewport.boundingBox();
  expect(box).not.toBeNull();
  const x = Math.round(box!.x + box!.width / 2);
  const bottom = Math.round(box!.y + box!.height - 20);
  if (touch) {
    const session = await page.context().newCDPSession(page);
    await session.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y: bottom }],
    });
    for (let offset = 20; offset <= Math.min(180, box!.height - 40); offset += 20) {
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: bottom - offset }],
      });
      await page.evaluate(() => new Promise(requestAnimationFrame));
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
    await session.detach();
  } else {
    await page.mouse.move(x, bottom);
    await page.mouse.wheel(0, 280);
  }
  await expect.poll(() => viewport.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
}

musicViewports(() => {
  for (const skin of builtinSkins) {
    for (const mode of ['light', 'dark']) {
      test('music attachment in ' + skin.id + ' ' + mode, async ({ page, hasTouch }, testInfo) => {
        const press = (button: Locator) => (hasTouch ? button.tap() : button.click());
        await page.addInitScript(
          ({ id, mode }) => {
            localStorage.setItem('fish-island:skin', id);
            localStorage.setItem('fish-island:color-mode', mode);
          },
          { id: skin.id, mode },
        );
        const state = await setup(page);
        await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
        let phase: 'error' | 'empty' | 'ready' = 'error';
        const pages: string[] = [];
        const playback: string[] = [];
        await page.route('**/api/third-party/music/**', async (route) => {
          const url = new URL(route.request().url());
          if (url.pathname.endsWith('/url')) {
            playback.push(url.searchParams.get('id') ?? '');
            await route.fulfill({ json: { code: 0, data: 'https://music.example.test/test.wav' } });
            return;
          }
          const pageNo = url.searchParams.get('page') ?? '1';
          pages.push(pageNo);
          if (phase === 'error') {
            await new Promise((resolve) => setTimeout(resolve, 350));
            await route.fulfill({ json: { code: 1, message: '合成查询失败' } });
            return;
          }
          const data =
            phase === 'empty'
              ? []
              : (pageNo === '1'
                  ? Array.from({ length: 20 }, (_, index) => index + 1)
                  : [20, 21]
                ).map((id) => ({ id: String(id), name: '歌曲 ' + id, artist: '合成歌手' }));
          await route.fulfill({ json: { code: 0, data } });
        });
        await page.route('https://music.example.test/test.wav', (route) =>
          route.fulfill({ contentType: 'audio/wav', body: silentAudio() }),
        );
        let publishFailure = true;
        let mutations = 0;
        for (const path of ['publish', 'update']) {
          await page.route('**/api/moments/' + path, (route) => {
            mutations++;
            if (publishFailure)
              return route.fulfill({ json: { code: 1, message: '合成发布失败' } });
            const body = route.request().postDataJSON() as {
              content: string;
              mediaJson: typeof state.media;
            };
            state.text = body.content;
            state.media = body.mediaJson;
            return route.fulfill({ json: { code: 0, data: path === 'publish' ? '1001' : true } });
          });
        }

        await press(page.getByRole('button', { name: '发布动态', exact: true }));
        const editor = page.getByRole('dialog', { name: '发布朋友圈' });
        const caption = editor.getByRole('textbox', { name: '动态内容' });
        const addMusic = editor.getByRole('button', { name: '添加音乐', exact: true });
        const addImage = editor.getByRole('button', { name: '添加图片', exact: true });
        expect((await addMusic.boundingBox())!.x).toBeLessThan((await addImage.boundingBox())!.x);
        expect((await addMusic.boundingBox())!.height).toBeGreaterThanOrEqual(44);
        await expect(editor.getByRole('button', { name: '发布', exact: true })).toBeDisabled();
        await caption.fill('写好文案后选歌');
        await press(addMusic);

        const picker = page.getByRole('dialog', { name: '选择音乐' });
        const source = picker.getByRole('combobox', { name: '音乐来源' });
        const search = picker.getByRole('button', { name: '搜索', exact: true });
        await expect(search).toBeDisabled();
        await press(source);
        await expect(page.getByRole('option', { name: '网易云' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(source).toBeFocused();
        await press(source);
        await press(page.getByRole('option', { name: 'QQ 音乐' }));
        await picker.getByRole('textbox', { name: '搜索歌曲或歌手' }).fill('测试歌曲');
        await press(search);
        await expect(picker.getByRole('status')).toHaveText('正在搜索歌曲…');
        await expect(picker.getByRole('alert')).toContainText('合成查询失败');
        phase = 'empty';
        await press(picker.getByRole('button', { name: '重试歌曲' }));
        await expect(picker.getByText('没有找到歌曲', { exact: false })).toBeVisible();
        phase = 'ready';
        pages.length = 0;
        await press(search);
        const viewport = picker.getByRole('region', { name: '选歌结果' });
        const first = picker.getByRole('button', { name: '选择 歌曲 1', exact: true });
        await expect(first).toBeVisible();
        await first.focus();
        const track = picker.locator('[data-orientation=vertical][data-state=visible]');
        await expect(track).toHaveCSS('visibility', hasTouch ? 'hidden' : 'visible');
        if (!hasTouch) await expect(track).toHaveCSS('opacity', '1');
        const widths = await viewport.evaluate((el) => ({
          reserved: parseInt(getComputedStyle(el).paddingInlineEnd, 10),
          scroll: el.scrollWidth,
          client: el.clientWidth,
        }));
        expect(widths.reserved).toBe(hasTouch ? 20 : 24);
        expect(widths.scroll).toBeLessThanOrEqual(widths.client);
        await scrollResults(page, viewport, hasTouch);
        await picker
          .getByRole('button', { name: '选择 歌曲 20', exact: true })
          .scrollIntoViewIfNeeded();
        const choice = picker.getByRole('button', { name: '选择 歌曲 21', exact: true });
        await expect(choice).toBeVisible();
        await choice.scrollIntoViewIfNeeded();
        await expect(picker.getByRole('button', { name: '选择 歌曲 20', exact: true })).toHaveCount(
          1,
        );
        expect(pages).toEqual(['1', '2']);
        if (skin.id === 'moyu-island' && mode === 'dark' && page.viewportSize()?.width !== 390)
          await page.screenshot({ path: testInfo.outputPath('music-picker.png') });
        await press(choice);

        const changeMusic = editor.getByRole('button', { name: '更换音乐', exact: true });
        await expect(changeMusic).toBeFocused();
        await expect(caption).toHaveValue('写好文案后选歌');
        expect(mutations).toBe(0);
        await caption.fill('选好歌后仍然可以改文案');
        const publish = editor.getByRole('button', { name: '发布', exact: true });
        await press(publish);
        await expect(editor.getByRole('alert')).toHaveText('合成发布失败');
        await expect(editor.getByText('歌曲 21', { exact: true })).toBeVisible();
        await expect(caption).toHaveValue('选好歌后仍然可以改文案');
        if (skin.id === 'moyu-island' && mode === 'dark' && page.viewportSize()?.width !== 390)
          await page.screenshot({ path: testInfo.outputPath('music-editor.png') });
        publishFailure = false;
        await press(publish);
        const play = page.getByRole('button', { name: '播放音乐 歌曲 21', exact: true });
        await expect(play).toBeVisible();
        await expect(play.locator('[data-media-disc]')).toBeVisible();
        await expect(play).toContainText('合成歌手');
        expect((await play.boundingBox())!.height).toBeGreaterThanOrEqual(96);
        const captureStyle = skin.id === 'moyu-island' && page.viewportSize()?.width !== 390;
        if (captureStyle) await play.screenshot({ path: testInfo.outputPath('music-card.png') });
        expect(state.text).toBe('选好歌后仍然可以改文案');
        expect(state.media).toEqual([
          { type: 'music', url: expect.stringContaining('https://y.qq.com/n/ryqq/songDetail/21#') },
        ]);
        await press(play);
        await expect.poll(() => playback).toEqual(['21']);
        await press(page.getByRole('button', { name: '暂停音乐', exact: true }));
        await press(page.getByRole('button', { name: '关闭音乐', exact: true }));
        await expect(play).toBeFocused();

        const images = Array.from({ length: 9 }, (_, index) => ({
          type: 'image',
          url: `https://circle.test/photo-${index}.svg`,
        }));
        state.media = [...state.media, ...images];
        await page.route('**/api/event_remind/**/page', (route) =>
          route.fulfill({
            json: {
              code: 0,
              data: {
                total: 1,
                records: [
                  {
                    id: '800',
                    senderUser: { userName: '合成通知岛友' },
                    action: 'like',
                    sourceContent: state.text,
                    sourceType: 4,
                    sourceId: fixturePost.id,
                    state: 1,
                  },
                ],
              },
            },
          }),
        );
        await page.route('**/api/moments/detail?*', (route) =>
          route.fulfill({
            json: {
              code: 0,
              data: { ...fixturePost, content: state.text, mediaJson: state.media },
            },
          }),
        );
        await press(page.getByRole('button', { name: '消息通知', exact: true }));
        const notifications = page.getByRole('dialog', { name: '全部互动消息', exact: true });
        await press(notifications.getByRole('button').filter({ hasText: '合成通知岛友' }));
        const detail = page.getByRole('region', { name: '动态详情', exact: true });
        const songLink = detail.getByRole('button', { name: '播放音乐 歌曲 21' });
        await expect(songLink).toHaveText('歌曲 21');
        await expect(songLink.locator('[data-media-disc]')).toHaveCount(0);
        expect((await songLink.boundingBox())!.height).toBeGreaterThanOrEqual(hasTouch ? 44 : 32);
        const labelBottom = await songLink.evaluate((button) => {
          const textRange = document.createRange();
          textRange.selectNodeContents(button);
          return textRange.getBoundingClientRect().bottom;
        });
        const firstPhoto = detail.getByRole('button', { name: '查看图片 1', exact: true });
        const spaceBeforeImage = (await firstPhoto.boundingBox())!.y - labelBottom;
        expect(spaceBeforeImage).toBeGreaterThanOrEqual(4);
        expect(spaceBeforeImage).toBeLessThanOrEqual(20);
        await songLink.focus();
        await expect(songLink).toBeFocused();
        if (captureStyle) await page.screenshot({ path: testInfo.outputPath('music-link.png') });
        await press(songLink);
        await expect.poll(() => page.locator('audio').evaluate((el) => el.paused)).toBe(false);
        await noOverflow(page);
        await press(detail.getByRole('button', { name: '更多动态操作' }));
        await press(page.getByRole('menuitem', { name: '修改' }));
        const edit = page.getByRole('dialog', { name: '编辑动态' });
        if (hasTouch)
          await page.evaluate(() => {
            document.documentElement.style.setProperty('--visual-viewport-height', '480px');
          });
        const editBody = edit.getByRole('region', { name: '动态编辑正文' });
        await expect
          .poll(() => editBody.evaluate((el) => el.scrollHeight - el.clientHeight))
          .toBeGreaterThan(0);
        await expect(edit.getByRole('button', { name: '保存修改' })).toBeInViewport();
        await scrollResults(page, editBody, hasTouch);
        const location = edit.getByRole('textbox', { name: '位置' });
        await location.focus();
        await expect(location).toBeInViewport();
        const post = page.getByRole('article', { name: '合成岛友的动态' });
        await press(edit.getByRole('button', { name: '移除音乐' }));
        await expect(edit.getByRole('button', { name: '添加音乐' })).toBeFocused();
        await press(edit.getByRole('button', { name: '保存修改' }));
        await expect(play).toHaveCount(0);
        await expect(post.getByText('选好歌后仍然可以改文案')).toBeVisible();
        expect(state.media).toEqual(images);
        await noOverflow(page);
      });
    }
  }
});
