import { expect, test, type Locator } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { setupPetCardPlay } from './pet-card-play-fixture';
import { setupPetCardCatalog } from './pet-card-catalog-fixture';
import { setupPet } from './pet-fixture';
import { assertPetLayout } from './pet-layout';
import { shortcutFixture } from './chat-game-shortcuts-fixture';
import { setupChatMenu } from './chat-menu-fixture';

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390]) {
      test(`${skin.id} ${mode} ${width}: shore layout and continuity`, async ({ page }, info) => {
        const mobile = width <= 760;
        await page.setViewportSize({ width, height: mobile ? 844 : 1000 });
        await page.addInitScript(() =>
          localStorage.setItem('fish-island:pet-camp-theme', 'classic'),
        );
        const state = await setupPet(page, skin.id, mode);
        Object.assign(state.pet.equipStats, {
          critRate: 0.1492,
          comboRate: 0.2569,
          dodgeRate: 0.1869,
          blockRate: 0.1301,
          lifesteal: 0.1585,
          critResistance: 0.12,
          dodgeResistance: 0.2189,
          blockResistance: 0.1082,
          comboResistance: 0.1833,
          lifestealResistance: 0.2011,
        });
        await page.reload({ waitUntil: 'domcontentloaded' });
        const camp = page.getByRole('region', { name: '伙伴营地', exact: true });
        const picker = camp.getByRole('combobox', { name: '营地主题' });
        const actor = camp.getByTestId('camp-actor');
        const shore = camp.locator('img[src$="moyu-shore.webp"]');
        const bag = camp.getByRole('complementary', { name: '营地行囊' });
        const hub = camp.getByRole('navigation', { name: '冒险挑战' });
        const scene = camp.getByRole('region', { name: '伙伴营地场景' });
        const treasure = camp.getByRole('region', { name: '营地挖宝' });
        const slot = bag.getByRole('button', { name: /^苔纹护腕/ }).nth(3);
        const activate = (element: Locator) => (mobile ? element.tap() : element.click());
        async function layout() {
          await assertPetLayout(page);
          await expect(camp.getByText(/不消耗积分，不产生收益/)).toHaveCount(0);
          const bounds = (await hub.boundingBox())!;
          expect(bounds.y + bounds.height).toBeLessThan((await scene.boundingBox())!.y);
          const viewport = page.getByRole('region', { name: '主内容滚动区', exact: true });
          await expect(page.locator('footer[aria-label="网站备案与版权"]:visible')).toHaveCount(0);
          await expect(
            viewport.locator('..').locator('[data-orientation="vertical"]:visible'),
          ).toHaveCount(0);
          if (!mobile) {
            expect(
              await viewport.evaluate((el) => el.scrollHeight - el.clientHeight),
            ).toBeLessThanOrEqual(1);
            const bottom = (node: Locator) =>
              node.evaluate((el) => el.getBoundingClientRect().bottom);
            const target = await bottom(treasure);
            expect(Math.abs((await bottom(bag)) - target)).toBeLessThanOrEqual(1);
            expect(
              Math.abs((await bottom(camp.getByRole('region', { name: '伙伴与装备' }))) - target),
            ).toBeLessThanOrEqual(1);
          }
          expect(await camp.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(
            1,
          );
          await expect(picker).toHaveCount(0);
          await expect(scene.getByText('拾贝海岸')).toBeVisible();
        }
        await activate(slot);
        await expect(camp.locator('dl[aria-label="伙伴属性"] dt')).toHaveCount(14);
        await expect(camp.getByText('14.92%', { exact: true })).toBeVisible();
        const columns = await bag
          .getByRole('button', { name: /^苔纹护腕/ })
          .evaluateAll((nodes) => {
            const first = nodes[0]!.getBoundingClientRect().top;
            return nodes.filter((node) => node.getBoundingClientRect().top === first).length;
          });
        expect(columns).toBeLessThanOrEqual(mobile ? 4 : 5);
        expect(columns).toBeGreaterThanOrEqual(3);
        const rings = camp.locator('dl[aria-label="伙伴属性"] [data-resist] dd');
        await expect(rings).toHaveCount(10);
        expect(
          await rings.evaluateAll((nodes) =>
            nodes.every((node) => {
              const rect = node.getBoundingClientRect();
              const css = getComputedStyle(node);
              return (
                Math.abs(rect.width - rect.height) < 1 &&
                css.borderRadius === '50%' &&
                css.backgroundImage.includes('conic-gradient') &&
                node.scrollWidth <= node.clientWidth + 1
              );
            }),
          ),
        ).toBe(true);
        await expect(camp.getByRole('button', { name: '椰林挖宝' })).toBeEnabled();
        const requests = () => state.requests.filter((path) => /^(pet|itemInstances)\//.test(path));
        const before = requests();
        await expect(shore).toHaveJSProperty('naturalWidth', 1024);
        await hub.evaluate(async (nav) => {
          const art = nav.querySelector('button span')!;
          const image = new Image();
          image.src = getComputedStyle(art).backgroundImage.slice(5, -2);
          await image.decode();
        });
        const shift = await shore.evaluate(
          (img) => img.getBoundingClientRect().top - img.parentElement!.getBoundingClientRect().top,
        );
        expect(shift < -100).toBe(mode === 'dark');
        await layout();
        const center = (await actor.boundingBox())!;
        for (const site of ['椰林', '礁石']) {
          const box = (await camp.getByRole('button', { name: site + '挖宝' }).boundingBox())!;
          expect(box.width).toBeGreaterThanOrEqual(44);
          expect(box.height).toBeGreaterThanOrEqual(44);
          expect(box.x + box.width <= center.x || box.x >= center.x + center.width).toBe(true);
        }
        await camp.getByRole('heading', { name: '伙伴营地', exact: true }).scrollIntoViewIfNeeded();
        if (skin.id === 'moyu-island') await page.screenshot({ path: info.outputPath('camp.png') });
        const ground = camp.getByRole('button', { name: /移动伙伴/ });
        await ground.scrollIntoViewIfNeeded();
        if (skin.id === 'moyu-island')
          await page.screenshot({ path: info.outputPath('shore.png') });
        const start = await actor.getAttribute('style');
        if (mobile) await ground.tap({ position: { x: 60, y: 165 } });
        else {
          await ground.focus();
          await page.keyboard.down('ArrowLeft');
          await expect(actor).not.toHaveAttribute('style', start!);
          await page.keyboard.up('ArrowLeft');
        }
        await expect(actor).not.toHaveAttribute('style', start!);
        await expect(actor).toHaveAttribute('data-moving', 'false');
        const moved = await actor.getAttribute('style');
        await expect(slot).toHaveAttribute('aria-pressed', 'true');
        expect(requests()).toEqual(before);
        for (const [title, category] of [
          ['宠物 Boss', '首领挑战'],
          ['宠物爬塔', '逐层试炼'],
          ['武道大会', null],
        ] as const) {
          const button = hub.getByRole('button', { name: title, exact: true });
          await activate(button);
          const dialog = page.getByRole('dialog', { name: category ? '挑战' : title, exact: true });
          await expect(dialog).toBeVisible();
          if (category)
            await expect(dialog.getByRole('combobox', { name: '挑战分类' })).toHaveText(category);
          if (mobile) await dialog.getByRole('button', { name: '关闭面板' }).tap();
          else await page.keyboard.press('Escape');
          await expect(dialog).not.toBeVisible();
          await expect(button).toBeFocused();
        }
        await expect(actor).toHaveAttribute('style', moved!);
        if (!mobile) {
          for (const viewport of [
            { width: 1366, height: 768 },
            { width: 1920, height: 1080 },
            { width, height: 1000 },
          ]) {
            await page.setViewportSize(viewport);
            await layout();
          }
        }
        await activate(camp.getByRole('button', { name: '椰林挖宝' }));
        await expect.poll(() => state.treasure.starts).toBe(1);
        await expect(ground).toBeDisabled();
        expect(state.treasure.starts).toBe(1);
        expect(state.treasure.reads).toBe(
          before.filter((path) => path === 'pet/treasure/status').length,
        );
        state.hold = true;
        await page.reload();
        await expect(camp.getByText('正在整理营地资料…').first()).toBeVisible();
        await expect.poll(() => state.heldMineRequests).toBeGreaterThan(0);
        await layout();
        state.hold = false;
        state.fail = true;
        state.release();
        await expect(camp.getByRole('alert')).toContainText('合成读取失败');
        await expect(hub.getByRole('button').first()).toBeDisabled();
        await layout();
        state.fail = false;
        state.empty = true;
        await activate(camp.getByRole('button', { name: '重试', exact: true }));
        const name = camp.getByRole('textbox', { name: '新伙伴名字' });
        await name.fill('海星');
        await layout();
        await expect(name).toHaveValue('海星');
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await expect(shore).toHaveJSProperty('naturalWidth', 1024);
        expect(
          await shore.evaluate((el) => el.parentElement!.getAnimations({ subtree: true }).length),
        ).toBe(0);
      });

      test(`${skin.id} ${mode} ${width}: shore in chat window`, async ({ page }) => {
        const mobile = width <= 760;
        await page.setViewportSize({ width, height: 844 });
        const chat = await setupChatMenu(page, skin.id, mode, 'user', async () => {
          await shortcutFixture(page);
        });
        try {
          const activate = (element: Locator) => (mobile ? element.tap() : element.click());
          const launcher = page
            .getByRole('button', { name: '打开宠物悬浮窗', exact: true })
            .filter({ visible: true });
          const draft = page.getByRole('textbox', { name: '消息草稿' });
          await draft.fill('合成测试草稿');
          const stats = chat.stats();
          await activate(launcher);
          const pet = page.getByRole('dialog', { name: '伙伴营地', exact: true });
          const picker = pet.getByRole('combobox', { name: '营地主题' });
          await expect(pet.getByText('拾贝海岸')).toBeVisible();
          await expect(picker).toHaveCount(0);
          const viewport = pet.getByRole('region', { name: '伙伴营地内容' });
          expect(
            await viewport.evaluate((el) => el.scrollWidth - el.clientWidth),
          ).toBeLessThanOrEqual(1);
          await setupPetCardCatalog(page);
          const fixture = await setupPetCardPlay(page);
          const cardEntry = pet.getByRole('button', { name: '宠物卡包', exact: true });
          await activate(cardEntry);
          const cards = page.getByRole('dialog', { name: '宠物卡包', exact: true });
          await expect(cards).toHaveCSS('background-image', /radial-gradient/);
          await expect(cards.getByText('正在读取宠物卡包…')).toBeVisible();
          fixture.releaseState();
          await expect(cards.getByRole('alert')).toContainText('HTTP 503');
          await activate(cards.getByRole('button', { name: '重试' }));
          await expect(cards.getByRole('button', { name: /免费领一包/ })).toBeEnabled();
          await activate(cards.getByRole('button', { name: '我的收藏' }));
          await expect(cards.getByText('开包收藏第一张宠物卡。')).toBeVisible();
          await activate(cards.getByRole('button', { name: '关闭宠物卡包' }));
          await expect(cardEntry).toBeFocused();
          await activate(pet.getByRole('button', { name: '收起游戏窗口' }));
          await activate(launcher);
          await expect(pet.getByText('拾贝海岸')).toBeVisible();
          await expect(picker).toHaveCount(0);
          await activate(pet.getByRole('button', { name: '关闭游戏窗口' }));
          await expect(draft).toHaveText('合成测试草稿');
          expect(chat.stats()).toEqual(stats);
          await page.goto('/pet', { waitUntil: 'domcontentloaded' });
          await expect(page.getByText('拾贝海岸')).toBeVisible({ timeout: 90000 });
          await expect(page.getByRole('combobox', { name: '营地主题' })).toHaveCount(0);
        } finally {
          chat.dispose();
        }
      });
    }
