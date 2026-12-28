import { expect, type Page, type Locator } from '@playwright/test';

import { start, waveDuration, emptyRecords, schoolNames, schools } from '../../src/domain/survivor';

export const key = 'fish-island:survivor:v1';
export const region = (page: Page) => page.getByRole('region', { name: '摸鱼幸存者', exact: true });
export const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
export async function fit(page: Page) {
  const root = region(page);
  await expect(root).toBeVisible();
  expect(
    await root.evaluate((el) =>
      [el, ...el.querySelectorAll('div,button,p,canvas,aside')]
        .filter((node) => {
          if (!node.getClientRects().length) return false;
          const box = node.getBoundingClientRect();
          return (
            box.left < -1 ||
            box.right > innerWidth + 1 ||
            node.scrollWidth > node.clientWidth + 1 ||
            (node.tagName === 'BUTTON' && box.height < (innerWidth <= 760 ? 44 : 32))
          );
        })
        .map((node) => node.className),
    ),
  ).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
}
export async function verifyGuide(page: Page, act: (el: Locator) => Promise<void>) {
  const btn = (name: string) => button(page, name);
  await act(btn('流派图鉴'));
  const book = page.getByRole('region', { name: '流派图鉴' });
  for (const school of schoolNames) {
    await act(btn(school));
    await expect(btn(school)).toHaveAttribute('aria-pressed', 'true');
    await expect(book).toContainText(schools[school].bonus);
    await expect(book.locator('[data-tier]')).toHaveCount(8);
  }
  await fit(page);
  await btn('赌运').focus();
  await page.keyboard.press('Escape');
  await expect(btn('流派图鉴')).toBeFocused();
}
export async function finish(
  page: Page,
  won: boolean,
  act: (el: Locator) => Promise<void>,
  stage = 1,
) {
  const run = start('spark', 'campaign', stage);
  run.phase = 'paused';
  run.tick = 9 * waveDuration + 1;
  run.hp = won ? 100 : 1;
  run.enemies = [{ kind: 'boss', hp: 1, max: 4000, x: run.x + (won ? 85 : 5), y: run.y, slow: 0 }];
  await page.evaluate(({ key, save }) => localStorage.setItem(key, JSON.stringify(save)), {
    key,
    save: { ...emptyRecords(), run, best: 10, cleared: stage - 1 },
  });
  await page.reload();
  await act(button(page, '继续冒险'));
  await expect(region(page).getByRole('status')).toHaveText(
    won ? (stage === 50 ? '50 关全部通关！' : '第 1 关通关！') : '被怪潮淹没了',
  );
  await fit(page);
}
export async function verifyModes(page: Page, act: (el: Locator) => Promise<void>) {
  const btn = (name: string) => button(page, name);
  const game = region(page);
  await finish(page, true, act, 50);
  await expect(btn('下一关')).toHaveCount(0);
  await act(btn('返回大厅'));
  await expect(game).toContainText('已通关 50 / 50');
  await act(btn('选择关卡'));
  await fit(page);
  await btn('第 50 关，已通关').focus();
  await expect(btn('第 50 关，已通关')).toBeInViewport();
  await act(btn('第 36 关，已通关'));
  await expect(game).toContainText('第 36 关 · 沉船墓地');
  await act(game.getByRole('button', { name: /无尽模式/ }));
  await act(btn('开始冒险'));
  await expect(game).toContainText('无尽 · 第 1 波');
  await act(btn('暂停'));
  const run = start('spark', 'endless');
  run.phase = 'draft';
  run.tick = 9 * waveDuration + 1;
  run.equipped = ['split', 'twin', 'cinder', 'blast', 'evade', 'dice'];
  run.choices = ['storm', 'splash', 'redraw'];
  run.enemies = [{ kind: 'boss', hp: 1, max: 4000, x: run.x + 65, y: run.y, slow: 0 }];
  await page.evaluate(
    ({ key, run }) => {
      const save = JSON.parse(localStorage.getItem(key)!);
      localStorage.setItem(key, JSON.stringify({ ...save, run }));
    },
    { key, run },
  );
  await page.reload();
  await expect(game).toContainText('激活连射');
  await fit(page);
  await act(game.getByRole('button', { name: /弹幕风暴/ }));
  await expect(game).toContainText('连射 · 已激活');
  await expect(game).toContainText('无尽 · 第 11 波');
  await expect(game).toContainText('一心二用');
  await act(btn('暂停'));
  await page.reload();
  await expect(game).toContainText('无尽 · 第 11 波');
  await expect(game).toContainText('连射 · 已激活');
  await fit(page);
  await act(btn('返回大厅'));
  await act(btn('结束本局'));
  await expect(game).toContainText('最高第 11 波');
  await expect(game).toContainText('已通关 50 / 50');
}
