import { expect, test, type Page } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { completeForumLocation, forumFixture } from './forum-fixture';
import { assertArea } from './sign-in-layout';

async function verifyShortEditor(page: Page, width: number, outputPath: string) {
  const mobile = width < 760;
  const create = page.getByRole('form', { name: '发布帖子' });
  await page.goto('/post/create');
  await completeForumLocation(page);
  await page.setViewportSize({ width, height: 540 });
  const scroll = create.getByRole('region', { name: '帖子编辑正文' });
  const bounds = (await scroll.boundingBox())!;
  const x = Math.floor(bounds.x + bounds.width - 34);
  const y = Math.floor(bounds.y + bounds.height - 35);
  if (mobile) {
    const touch = await page.context().newCDPSession(page);
    await touch.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x, y }],
    });
    for (const distance of [30, 75, 120, 175])
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x, y: y - distance }],
      });
    await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await touch.detach();
  } else {
    await page.mouse.move(x, y);
    await page.mouse.wheel(0, 340);
  }
  await expect.poll(() => scroll.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
  await create.getByRole('textbox', { name: /封面图片地址/ }).fill('https://forum.test/cover.png');
  await expect(scroll.locator('..').locator('[data-orientation="vertical"]')).toHaveCount(1);
  await assertArea(scroll, mobile);
  await scroll.evaluate((element) => element.scrollTo(0, 0));
  await page.screenshot({ path: outputPath, scale: 'css' });
}

for (const width of [1440, 375, 390]) {
  const mobile = width < 760;
  test.describe(`编辑器 ${width}px`, () => {
    test.describe.configure({ timeout: 60000 });
    test.use({ viewport: { width, height: 900 }, isMobile: mobile, hasTouch: mobile });
    for (const skin of builtinSkins) {
      for (const mode of ['light', 'dark']) {
        test(`${skin.id} ${mode} 创建与编辑共用工作区`, async ({ page }, info) => {
          const state = await forumFixture(page, skin.id, mode);
          const activate = async (control: ReturnType<typeof page.getByRole>) => {
            if (mobile) await control.tap();
            else await control.press('Enter');
          };
          await page.goto('/post/create');
          const picker = page.getByRole('dialog', { name: '标记地点' });
          const search = picker.getByRole('textbox', { name: '搜索地点' });
          const searchButton = picker.getByRole('button', { name: '搜索', exact: true });
          await expect(picker.getByRole('button', { name: '确认位置' })).toBeDisabled();
          await expect(picker.getByRole('combobox')).toHaveCount(0);
          await search.fill('天安门');
          state.placeStatus = 'loading';
          await activate(searchButton);
          await expect(picker.getByText('正在搜索地点…')).toBeVisible();
          await expect(picker.getByRole('button', { name: /天安门广场/ })).toBeVisible();
          state.placeStatus = 'empty';
          await activate(searchButton);
          await expect(picker.getByText('未找到地点，试试更具体的关键词。')).toBeVisible();
          state.placeStatus = 'error';
          await activate(searchButton);
          await expect(picker.getByRole('alert')).toContainText('地点服务暂不可用');
          state.placeStatus = 'ready';
          await completeForumLocation(page);
          const create = page.getByRole('form', { name: '发布帖子' });
          const title = create.getByRole('textbox', { name: '标题' });
          await expect(title).toBeVisible({ timeout: 15000 });
          const publish = create.getByRole('button', { name: '发布帖子' });
          await expect(publish).toBeDisabled();
          const body = create.getByRole('textbox', { name: '正文', exact: true });
          const preview = create.getByRole('region', { name: '正文预览' });
          await expect(preview).toBeHidden();
          await title.fill('海岸散步记录');
          await body.fill('沿着海岸线往灯塔走。');
          await body.evaluate((element: HTMLTextAreaElement) => element.select());
          await activate(create.getByRole('button', { name: '加粗', exact: true }));
          await expect(body).toHaveValue('**沿着海岸线往灯塔走。**');
          await expect(body).toBeFocused();
          await activate(create.getByRole('button', { name: '预览正文' }));
          await expect(body).toBeHidden();
          await expect(preview.locator('strong')).toHaveText('沿着海岸线往灯塔走。');
          await activate(create.getByRole('button', { name: '继续编辑' }));
          await expect(body).toHaveValue('**沿着海岸线往灯塔走。**');
          const tags = create.getByRole('textbox', { name: /标签/ });
          await tags.fill('海岛, 散步');
          await create
            .getByRole('textbox', { name: /封面图片地址/ })
            .fill('https://forum.test/cover.png');
          await activate(create.getByRole('button', { name: '返回选点' }));
          await expect(picker).toBeVisible();
          await activate(picker.getByRole('button', { name: '返回正文' }));
          await expect(title).toHaveValue('海岸散步记录');
          state.saveFail = true;
          await activate(publish);
          await expect(create.getByRole('alert')).toContainText('保存失败');
          await expect(tags).toHaveValue('海岛, 散步');
          await expect(title).toHaveValue('海岸散步记录');
          state.saveFail = false;
          await activate(publish);
          await expect(page).toHaveURL('/post/12');
          await activate(page.getByRole('button', { name: '编辑帖子', exact: true }));
          const editDialog = page.getByRole('dialog', { name: '编辑帖子' });
          const editor = editDialog.getByRole('form', { name: '编辑帖子' });
          const editTitle = editor.getByRole('textbox', { name: '标题' });
          await expect(editTitle).toHaveValue('岛上的第 12 个话题');
          await expect(editor.getByRole('region', { name: '正文预览' })).toBeHidden();
          await editTitle.fill('改好的海岸散步记录');
          const location = editor.getByRole('button', { name: '补充地点' });
          await activate(location);
          await expect(picker).toBeVisible();
          await page.keyboard.press('Escape');
          await expect(location).toBeFocused();
          await expect(editTitle).toHaveValue('改好的海岸散步记录');
          await activate(location);
          await completeForumLocation(page);
          await expect(editTitle).toHaveValue('改好的海岸散步记录');
          const save = editor.getByRole('button', { name: '保存修改' });
          state.saveFail = true;
          await activate(save);
          await expect(editor.getByRole('alert')).toContainText('保存失败');
          await expect(editTitle).toHaveValue('改好的海岸散步记录');
          state.saveFail = false;
          await activate(save);
          await expect(editDialog).toBeHidden();
          expect(state.saved).toMatchObject({
            id: '12',
            title: '改好的海岸散步记录',
            regionCode: '110000',
            latitude: 39.907241,
            longitude: 116.391373,
          });
          await activate(page.getByRole('button', { name: '编辑帖子', exact: true }));
          await activate(editor.getByRole('button', { name: '取消' }));
          await expect(page).toHaveURL('/post/12');
          await verifyShortEditor(page, width, info.outputPath('editor.png'));
        });
      }
    }
  });
}
