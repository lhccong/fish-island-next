import { expect, test } from '@playwright/test';
import { builtinSkins } from '../../src/skins/builtin';
import { shortcutFixture } from './chat-game-shortcuts-fixture';
import { setupChatMenu } from './chat-menu-fixture';
import { fixtureCards, setupPetCardCatalog } from './pet-card-catalog-fixture';
import { setupPetCardPlay } from './pet-card-play-fixture';
import { activate } from './pet-cards-flow';
import { assertPetLayout } from './pet-layout';

test.use({ hasTouch: true, reducedMotion: 'reduce' });

for (const skin of builtinSkins)
  for (const mode of ['light', 'dark'])
    for (const width of [1440, 375, 390]) {
      test(`showcase presets ${skin.id} ${mode} ${width}`, async ({ page }, info) => {
        await page.setViewportSize({ width, height: 844 });
        const mobile = width <= 760;
        const first = fixtureCards.find(({ id }) => id === 'radish')!;
        const second = fixtureCards.find(({ id }) => id === 'fox')!;
        let fixture!: Awaited<ReturnType<typeof setupPetCardPlay>>;
        let pet!: Awaited<ReturnType<typeof shortcutFixture>>;
        const chat = await setupChatMenu(page, skin.id, mode, 'user', async () => {
          pet = await shortcutFixture(page, () =>
            fixture.showcasedCards().map(({ cardId, stars }) => {
              const card = cardId === first.id ? first : second;
              return { ...card, stars, portrait: card.artPortrait };
            }),
          );
          await setupPetCardCatalog(page);
          fixture = await setupPetCardPlay(page, {
            collection: [first, second].map(({ id }) => ({
              cardId: id,
              stars: 1,
              duplicates: 0,
              showcased: false,
              upgradeCost: 1,
            })),
          });
        });
        chat.dispose();
        const applyIds: string[] = [];
        const renameIds: string[] = [];
        let releaseApply!: () => void;
        const firstApply = new Promise<void>((resolve) => {
          releaseApply = resolve;
        });
        await page.route('**/api/pet/cards/actions', async (route) => {
          const action = route.request().postDataJSON();
          if (action.type === 'renameShowcasePreset') {
            renameIds.push(action.requestId);
            if (renameIds.length === 1) return route.fulfill({ status: 503 });
          }
          if (action.type === 'applyShowcasePreset') {
            applyIds.push(action.requestId);
            if (applyIds.length === 1) {
              await firstApply;
              return route.fulfill({ status: 503 });
            }
          }
          return route.fallback();
        });
        await page.goto('/pet?panel=cards', { waitUntil: 'domcontentloaded' });
        const dialog = page.getByRole('dialog', { name: '宠物卡包', exact: true });
        const collection = dialog.getByRole('button', { name: '我的收藏' });
        const shelf = dialog.getByRole('region', { name: '宠物卡片展示柜' });
        const presets = shelf.getByRole('region', { name: '展示柜预设' });
        const group = (slot: number) =>
          presets.getByRole('group', { name: `预设 ${slot}`, exact: true });
        const save = (slot: number) =>
          group(slot).getByRole('button', { name: `保存预设 ${slot}` });
        const edit = (slot: number) =>
          group(slot).getByRole('button', { name: `编辑预设 ${slot}` });
        const enable = (slot: number) =>
          group(slot).getByRole('button', { name: `启用预设 ${slot}` });
        const editor = page.getByRole('dialog', { name: /^(编辑|保存)预设/ });
        const name = editor.getByRole('textbox', { name: '预设名称' });
        const place = (card: typeof first) =>
          dialog.getByRole('button', { name: `上架${card.name}`, exact: true });
        const remove = (card: typeof first) =>
          shelf.getByRole('button', { name: `下架${card.name}`, exact: true });
        async function store(slot: number, label: string) {
          await activate(save(slot), mobile);
          await name.fill(label);
          await activate(editor.getByRole('button', { name: '保存', exact: true }), mobile);
          await expect(editor).toBeHidden();
          await expect(group(slot)).toContainText(label);
        }

        await expect(dialog.getByRole('status')).toHaveText('正在读取宠物卡包…');
        fixture.releaseState();
        await expect(dialog.getByRole('alert')).toContainText('HTTP 503');
        await activate(dialog.getByRole('button', { name: '重试' }), mobile);
        await activate(collection, mobile);
        await expect(presets.getByText('未保存')).toHaveCount(3);
        await expect(save(1)).toBeDisabled();
        await expect(save(1)).toHaveCSS('min-height', mobile ? '44px' : '32px');
        await activate(place(first), mobile);
        await store(1, '海岛探险');
        if (!mobile) await expect(edit(1)).toBeFocused();
        await activate(place(second), mobile);
        await store(2, '双卡对战');
        await activate(remove(first), mobile);
        await store(3, '单卡练习');

        await activate(edit(1), mobile);
        await expect(name).toHaveValue('海岛探险');
        await expect(name).toHaveCSS('min-height', mobile ? '44px' : '32px');
        await name.fill('  ');
        await expect(editor.getByRole('button', { name: '保存名称' })).toBeDisabled();
        await name.fill('主力阵容');
        if (mobile) await activate(editor.getByRole('button', { name: '保存名称' }), mobile);
        else await name.press('Enter');
        await expect(editor.getByRole('alert')).toContainText('HTTP 503');
        await expect(name).toHaveValue('主力阵容');
        await activate(editor.getByRole('button', { name: '保存名称' }), mobile);
        await expect(editor).toBeHidden();
        expect(renameIds).toHaveLength(2);
        expect(renameIds[1]).toBe(renameIds[0]);
        await expect(group(1)).toContainText('主力阵容');
        await expect(group(3)).toContainText('使用中');

        if (!mobile) {
          await edit(1).hover();
          await edit(1).focus();
          await page.keyboard.press('Enter');
          await expect(name).toBeFocused();
          await page.keyboard.press('Escape');
        } else {
          await activate(edit(1), mobile);
          await activate(editor.getByRole('button', { name: '关闭预设编辑' }), mobile);
        }
        await expect(editor).toBeHidden();
        if (!mobile) await expect(edit(1)).toBeFocused();

        const before = pet.petRequests;
        await activate(enable(1), mobile);
        await expect(dialog.getByText('正在保存…')).toBeVisible();
        await expect(enable(1)).toBeDisabled();
        await expect(remove(second)).toBeVisible();
        releaseApply();
        await expect(dialog.getByRole('alert')).toContainText('HTTP 503');
        await expect(remove(second)).toBeVisible();
        await activate(enable(1), mobile);
        await expect(group(1)).toContainText('使用中');
        await expect(remove(first)).toBeVisible();
        await expect(remove(second)).toHaveCount(0);
        await expect(shelf.getByRole('region', { name: '宠物战斗属性加成' })).toContainText(
          `生命 +${first.stats.health}`,
        );
        await expect(presets.getByText(/使用中/)).toHaveCount(1);
        expect(applyIds).toHaveLength(2);
        expect(applyIds[1]).toBe(applyIds[0]);
        await expect.poll(() => pet.petRequests).toBeGreaterThan(before);
        await expect(page.locator('ul[aria-label="上架宠物卡片"] li')).toHaveAttribute(
          'aria-label',
          new RegExp(first.name),
        );

        await activate(edit(3), mobile);
        await activate(editor.getByRole('button', { name: '覆盖阵容' }), mobile);
        await expect(editor).toBeHidden();
        await expect(group(3)).toContainText('使用中');
        await activate(enable(2), mobile);
        await expect(remove(first)).toBeVisible();
        await expect(remove(second)).toBeVisible();
        await activate(enable(3), mobile);
        await expect(remove(second)).toHaveCount(0);
        await assertPetLayout(page);
        expect(
          await presets.evaluate((element) => element.scrollWidth - element.clientWidth),
        ).toBeLessThanOrEqual(1);
        const rows = await presets
          .getByRole('group')
          .evaluateAll(
            (items) => new Set(items.map((item) => item.getBoundingClientRect().top)).size,
          );
        expect(rows).toBe(mobile ? 3 : 1);
        if (skin.id === 'moyu-island' && width !== 390) {
          await presets.screenshot({ path: info.outputPath('showcase-presets.png') });
          await activate(edit(3), mobile);
          await editor.screenshot({ path: info.outputPath('showcase-preset-editor.png') });
        }
        await page.reload({ waitUntil: 'domcontentloaded' });
        await activate(collection, mobile);
        await expect(group(1)).toContainText('主力阵容');
        await expect(group(2)).toContainText('双卡对战');
        await expect(group(3)).toContainText('使用中');

        await page.goto('/chat', { waitUntil: 'domcontentloaded' });
        await activate(
          page
            .getByRole('button', { name: '打开宠物悬浮窗', exact: true })
            .filter({ visible: true }),
          mobile,
        );
        const camp = page.getByRole('dialog', { name: '伙伴营地', exact: true });
        await activate(camp.getByRole('button', { name: /宠物卡包/ }), mobile);
        await activate(collection, mobile);
        await expect(group(3)).toContainText('使用中');
        await activate(enable(2), mobile);
        await expect(group(2)).toContainText('使用中');
        await expect(remove(first)).toBeVisible();
        await expect(remove(second)).toBeVisible();
        await assertPetLayout(page);
        await activate(dialog.getByRole('button', { name: '关闭宠物卡包' }), mobile);
        await expect(camp).toBeVisible();
      });
    }
