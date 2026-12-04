import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { mockProfile } from './account-profile-fixture';
import { noOverflow } from './fish-circle-fixture';
import { checkProfileScrollGutter } from './profile-scroll-layout';

const wish =
  '送上一份迟到的生日祝福！祝你新的一岁万事顺意，摸鱼开心。摸鱼岛已为你补发今年的 888 生日积分。';

for (const skin of builtinSkins) {
  for (const mode of ['light', 'dark']) {
    test(`${skin.id} ${mode} · 登记生日并查看祝福`, async ({ page }, info) => {
      test.setTimeout(90_000);
      await page.addInitScript(
        ({ skinId, mode }) => {
          localStorage.setItem('fish-island:skin', skinId);
          localStorage.setItem('fish-island:color-mode', mode);
        },
        { skinId: skin.id, mode },
      );
      const profile = await mockProfile(page, mode);
      await page.route('**/api/moments/**', (route) =>
        route.fulfill({ json: { code: 0, data: { records: [], total: 0 } } }),
      );
      const touch = !!info.project.use.hasTouch;
      const activate = (target: Locator) => (touch ? target.tap() : target.click());
      let birthday: { month: number; day: number } | null = null;
      let reads = 0;
      let writes = 0;
      let readWish = false;
      let failRead = true;
      let releaseRead!: () => void;
      let releaseSave!: () => void;
      const readGate = new Promise<void>((resolve) => (releaseRead = resolve));
      const saveGate = new Promise<void>((resolve) => (releaseSave = resolve));
      await page.route('**/api/user/birthday', async (route) => {
        expect(route.request().headers()['synthetic-session']).toBe('synthetic-value');
        if (route.request().method() === 'GET') {
          reads++;
          if (failRead) {
            await readGate;
            return route.fulfill({ json: { code: 50000, message: '暂时无法读取生日。' } });
          }
        } else {
          const date = route.request().postDataJSON();
          expect(date).toEqual({ month: 2, day: 29 });
          if (++writes === 1)
            return route.fulfill({ json: { code: 50000, message: '暂时无法保存生日。' } });
          await saveGate;
          birthday = date;
        }
        return route.fulfill({ json: { code: 0, data: birthday } });
      });
      await page.route('**/api/event_remind/**', (route) => {
        const path = new URL(route.request().url()).pathname;
        if (path.endsWith('/count'))
          return route.fulfill({ json: { code: 0, data: birthday && !readWish ? 1 : 0 } });
        if (path.endsWith('/batch/read')) {
          expect(route.request().postDataJSON().ids).toEqual(['801']);
          readWish = true;
          return route.fulfill({ json: { code: 0, data: true } });
        }
        return route.fulfill({
          json: {
            code: 0,
            data: {
              total: birthday ? 1 : 0,
              records: birthday
                ? [
                    {
                      id: '801',
                      sourceType: 0,
                      sourceId: '-1',
                      senderId: '-1',
                      action: 'birthday_wish',
                      state: readWish ? 1 : 0,
                      sourceContent: wish,
                    },
                  ]
                : [],
            },
          },
        });
      });

      const account = page.getByRole('button', { name: '用户菜单', exact: true });
      const dialog = page.getByRole('dialog', { name: '修改个人信息', exact: true });
      const settings = dialog.getByRole('region', { name: '生日', exact: true });
      const month = settings.getByRole('combobox', { name: '生日月份' });
      const day = settings.getByRole('combobox', { name: '生日日期' });
      const save = settings.getByRole('button', { name: '保存生日' });
      const toggle = settings.getByRole('button', { name: '设置生日', exact: true });
      const collapse = settings.getByRole('button', { name: '收起生日设置' });
      const close = dialog.getByRole('button', { name: '关闭个人资料' });
      const draft = dialog.getByPlaceholder('介绍一下自己吧（最多100字）');
      const confirmation = page.getByRole('dialog', { name: '确认生日' });
      const openEditor = async () => {
        await activate(account);
        await expect(page.getByRole('menuitem', { name: '生日', exact: true })).toHaveCount(0);
        await activate(page.getByRole('menuitem', { name: '修改信息', exact: true }));
      };

      await page.goto('/user/login', { waitUntil: 'domcontentloaded' });
      await page.getByRole('textbox', { name: '账号或邮箱', exact: true }).fill('synthetic-user');
      await page.getByLabel('密码', { exact: true }).fill('synthetic-password');
      await activate(page.getByRole('dialog').getByRole('button', { name: '登录', exact: true }));
      await expect(page).toHaveURL('/');
      await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
      await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      expect(reads).toBe(0);
      await openEditor();
      const { viewport: content, viewportBox, railBox } = await checkProfileScrollGutter(page);
      expect(reads).toBe(0);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(settings.getByText('每年生日送 888 积分')).toBeVisible();
      if (skin.id === 'moyu-island' && !touch && mode === 'light')
        await page.screenshot({ path: info.outputPath('birthday-entry-desktop.png') });
      if (skin.id === 'pixel-island' && info.project.name === 'mobile-375' && mode === 'dark')
        await page.screenshot({ path: info.outputPath('birthday-entry-mobile.png') });
      const draftText = '编辑中的简介保留原样';
      await draft.fill(draftText);
      if (touch) {
        const scrollBefore = await content.evaluate((element) => element.scrollTop);
        const session = await page.context().newCDPSession(page);
        const x = viewportBox.x + viewportBox.width - 12;
        const y = viewportBox.y + viewportBox.height - 16;
        await session.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x, y }],
        });
        for (let step = 1; step <= 6; step++) {
          await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x, y: y - step * 24 }],
          });
        }
        await session.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
        await session.detach();
        await expect
          .poll(() => content.evaluate((element) => element.scrollTop))
          .toBeGreaterThan(scrollBefore);
      }
      await toggle.scrollIntoViewIfNeeded();
      await activate(toggle);
      await expect(collapse).toHaveAttribute('aria-expanded', 'true');
      await expect(settings).toContainText('今年生日已过，登记后补发');
      await expect(settings.getByRole('status')).toHaveText('正在读取生日…');
      await noOverflow(page);
      releaseRead();
      await expect(settings.getByRole('alert')).toHaveText('暂时无法读取生日。');
      failRead = false;
      await activate(settings.getByRole('button', { name: '重试', exact: true }));
      await expect(month).toBeEnabled();
      const readsBeforeSave = reads;
      await expect(day).toBeDisabled();
      await expect(save).toBeDisabled();
      if (!touch) {
        await month.hover();
        await month.press('Space');
        await expect(page.getByRole('listbox', { name: '生日月份' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(month).toBeFocused();
        await expect(month).toHaveCSS('outline-style', 'solid');
      }
      await activate(month);
      await activate(page.getByRole('option', { name: '2月', exact: true }));
      await activate(day);
      const options = page.getByRole('listbox', { name: '生日日期' });
      await expect(options.getByRole('option')).toHaveCount(29);
      await activate(options.getByRole('option', { name: '29日', exact: true }));
      await expect(day).toHaveText('29日');
      await expect(day).toBeFocused();
      await expect(save).toBeEnabled();
      if (skin.id === 'moyu-island' && mode === 'light') {
        const switchAppearance = (skinId: string, mode: string) =>
          page.evaluate(
            async ({ skinId, mode }) => {
              const appearanceModule = '/src/features/appearance/model/appearance-store.ts';
              const { useAppearanceStore } = await import(appearanceModule);
              useAppearanceStore.getState().setSkinId(skinId);
              useAppearanceStore.getState().setColorMode(mode);
            },
            { skinId, mode },
          );
        await switchAppearance('wps', 'dark');
        await expect(page.locator('html')).toHaveAttribute('data-skin', 'wps');
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', 'dark');
        await expect(month).toHaveText('2月');
        await expect(day).toHaveText('29日');
        expect(reads).toBe(readsBeforeSave);
        await switchAppearance(skin.id, mode);
        await expect(page.locator('html')).toHaveAttribute('data-skin', skin.id);
        await expect(page.locator('html')).toHaveAttribute('data-color-mode', mode);
      }
      const control = (await day.boundingBox())!;
      expect(control.height).toBeGreaterThanOrEqual(44);
      expect(railBox.x - control.x - control.width).toBeGreaterThanOrEqual(touch ? 12 : 16);
      await expect(save).toHaveCSS('min-height', touch ? '44px' : '32px');
      await expect(content).toHaveCSS('padding-right', touch ? '20px' : '24px');
      expect(await content.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(
        0,
      );
      await noOverflow(page);
      if (skin.id === 'moyu-island' && !touch && mode === 'light')
        await page.screenshot({ path: info.outputPath('birthday-desktop.png') });
      if (skin.id === 'pixel-island' && info.project.name === 'mobile-375' && mode === 'dark')
        await page.screenshot({ path: info.outputPath('birthday-mobile.png') });

      await content.press('End');
      await expect(dialog.getByRole('textbox', { name: '被戳后缀' })).toBeInViewport({ ratio: 1 });

      await activate(save);
      await expect(confirmation).toContainText('你的生日是 2月29日');
      await activate(confirmation.getByRole('button', { name: '取消' }));
      await expect(save).toBeFocused();
      expect(writes).toBe(0);
      await activate(save);
      await activate(confirmation.getByRole('button', { name: '确认登记' }));
      await expect(settings.getByRole('alert')).toHaveText('暂时无法保存生日。');
      await expect(day).toHaveText('29日');
      await activate(save);
      await activate(confirmation.getByRole('button', { name: '确认登记' }));
      await expect(settings.getByRole('status')).toHaveText('保存中…');
      await expect(month).toBeDisabled();
      releaseSave();
      await expect(settings.getByRole('status')).toContainText('2月29日');
      await expect(settings.getByRole('status')).toContainText('生日已登记，无法修改');
      await expect(month).toHaveCount(0);
      await expect(draft).toHaveValue(draftText);
      expect(profile.updates).toBe(0);
      expect(reads).toBe(readsBeforeSave);
      await noOverflow(page);
      await activate(collapse);
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await expect(toggle).toBeFocused();
      await activate(close);
      await expect(account).toBeFocused();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await openEditor();
      await activate(toggle);
      await expect(settings.getByRole('status')).toContainText('2月29日');
      if (touch) await activate(close);
      else await page.keyboard.press('Escape');
      await expect(account).toBeFocused();
      expect(writes).toBe(2);

      if (touch) {
        await activate(page.getByRole('link', { name: '发现', exact: true }));
        await activate(page.getByRole('link', { name: /^朋友圈/ }));
      } else {
        await activate(page.getByRole('link', { name: '鱼小圈', exact: true }));
      }
      const bell = page.getByRole('button', { name: '消息通知', exact: true });
      await expect(bell.getByLabel('1 条未读通知')).toBeVisible({ timeout: 15_000 });
      await activate(bell);
      const row = page.getByRole('button').filter({ hasText: '送来生日祝福' });
      await expect(row).toHaveAttribute('data-unread', 'true');
      await activate(row);
      const detail = page.getByRole('region', { name: '通知详情', exact: true });
      await expect(detail.getByText(wish, { exact: true })).toBeVisible();
      await expect(detail.getByText('此类消息的关联详情尚未迁移。')).toHaveCount(0);
      await noOverflow(page);
      await activate(detail.getByRole('button', { name: '返回鱼小圈' }));
      await expect(bell).toBeFocused();
      await expect.poll(() => readWish).toBe(true);
      await expect(bell.getByLabel('1 条未读通知')).toHaveCount(0);
    });
  }
}
