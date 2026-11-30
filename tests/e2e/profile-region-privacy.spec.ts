import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { mockProfile } from './account-profile-fixture';
import { checkProfileScrollGutter } from './profile-scroll-layout';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode}: save and restore region privacy`, async ({ page }, info) => {
      await page.addInitScript(
        ({ skinId, mode }) => {
          localStorage.setItem('fish-island:skin', skinId);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skinId: skin.id, mode },
      );
      const state = await mockProfile(page, mode);
      await page.goto('/user/login');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      await page.getByRole('textbox', { name: '账号或邮箱', exact: true }).fill('synthetic-user');
      await page.getByLabel('密码', { exact: true }).fill('synthetic-password');
      await page.getByRole('dialog').getByRole('button', { name: '登录', exact: true }).click();

      const mobile = page.viewportSize()!.width <= 760;
      const activate = (target: Locator) => (mobile ? target.tap() : target.click());
      const account = page.getByRole('button', { name: '用户菜单', exact: true });
      const dialog = page.getByRole('dialog');
      const close = dialog.getByRole('button', { name: '关闭个人资料', exact: true });
      const edit = dialog.getByRole('button', { name: '修改信息', exact: true });
      const save = dialog.getByRole('button', { name: '保存修改', exact: true });
      const privacy = dialog.getByRole('switch', { name: '地区不分享', exact: true });
      const preference = dialog.locator('dl > div').filter({ hasText: '地区不分享' }).locator('dd');
      const openProfile = async () => {
        await activate(account);
        await activate(page.getByRole('menuitem', { name: '个人资料与签到', exact: true }));
      };

      await openProfile();
      await expect(preference).toHaveText('已关闭');
      await activate(edit);
      const { viewport, viewportBox, railBox } = await checkProfileScrollGutter(page);
      if (mobile) {
        const touch = await page.context().newCDPSession(page);
        const x = viewportBox.x + viewportBox.width / 2;
        const y = viewportBox.y + viewportBox.height - 24;
        await touch.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (let step = 1; step <= 6; step++) {
          await touch.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - step * 24 }],
          });
        }
        await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await touch.detach();
        await expect
          .poll(() => viewport.evaluate((element) => element.scrollTop))
          .toBeGreaterThan(0);
        await privacy.scrollIntoViewIfNeeded();
        await activate(privacy);
      } else {
        await privacy.hover();
        await privacy.press('Space');
        await expect(privacy).toBeFocused();
        await expect(privacy).toHaveCSS('outline-width', '2px');
        await expect(privacy).toHaveCSS('outline-style', 'solid');
      }
      await expect(privacy).toBeChecked();
      await expect(privacy).toBeInViewport({ ratio: 1 });
      const switchBox = (await privacy.boundingBox())!;
      expect(switchBox.height).toBeGreaterThanOrEqual(44);
      expect(switchBox.x + switchBox.width + 4).toBeLessThanOrEqual(railBox.x);
      if (skin.id === 'moyu-island' && (mobile ? mode === 'dark' : mode === 'light')) {
        await page.screenshot({ path: info.outputPath('region-privacy.png') });
      }
      await activate(dialog.getByRole('button', { name: '取消', exact: true }));
      await expect(preference).toHaveText('已关闭');
      expect(state.updates).toBe(0);

      await activate(edit);
      await expect(privacy).not.toBeChecked();
      await activate(privacy);
      state.fail = true;
      await activate(save);
      await expect(dialog.getByRole('alert')).toContainText('本月已修改');
      await expect(privacy).toBeChecked();
      state.fail = false;
      state.saving = true;
      const enabling = page.waitForRequest('**/api/user/update/my');
      await activate(save);
      expect((await enabling).postDataJSON()).toMatchObject({ hideRegion: true });
      await expect(privacy).toBeDisabled();
      await expect(dialog.getByRole('status')).toHaveText('保存中…');
      await expect.poll(() => Boolean(state.releaseSave)).toBe(true);
      state.releaseSave!();
      state.saving = false;
      await expect(preference).toHaveText('已开启');
      await expect(dialog.getByRole('status')).toHaveText('个人信息已保存');
      await activate(close);
      await expect(account).toBeFocused();

      await page.reload();
      await openProfile();
      await expect(preference).toHaveText('已开启');
      await activate(edit);
      await expect(privacy).toBeChecked();
      const unchanged = page.waitForRequest('**/api/user/update/my');
      await activate(save);
      expect((await unchanged).postDataJSON()).not.toHaveProperty('hideRegion');
      await expect(preference).toHaveText('已开启');
      await activate(edit);
      await activate(privacy);
      const disabling = page.waitForRequest('**/api/user/update/my');
      await activate(save);
      expect((await disabling).postDataJSON()).toMatchObject({ hideRegion: false });
      await expect(preference).toHaveText('已关闭');
    });
  }
