import { expect, type Locator } from '@playwright/test';

export const syntheticLikers = [
  { id: '410', name: '本人合成' },
  { id: '411', name: '本人合成' },
  { id: '412', name: '换行测试点赞者'.repeat(8) },
  ...['岛友', '小岛看海', '合成长昵称', '海风', '合成椰子', '晚霞与云'].map((name, index) => ({
    id: String(420 + index),
    name,
  })),
];

export async function expectLikerLayout(firstLiker: Locator, mobile: boolean) {
  const layout = await firstLiker.evaluate((button) => {
    const panel = button.closest('p')!;
    const buttons = [...panel.querySelectorAll('button')];
    const targets = buttons.map((target) => target.getBoundingClientRect());
    const bounds = panel.getBoundingClientRect();
    const names = button.parentElement!.parentElement!;
    const commas = [...names.querySelectorAll('span')].filter((span) => span.textContent === ',');
    const namesStyle = getComputedStyle(names);
    const lineHeight = parseFloat(namesStyle.lineHeight);
    const longNameEnd = buttons[2]!.querySelector('span')!.getBoundingClientRect().bottom;
    return {
      separators: commas.filter((separator) => getComputedStyle(separator).display !== 'none')
        .length,
      firstSeparatorGap: Math.abs(
        commas[0]!.getBoundingClientRect().right - button.getBoundingClientRect().right,
      ),
      lineHeightDifference: Math.abs(button.getBoundingClientRect().height - lineHeight),
      longNameCommaOnLastLine: longNameEnd >= targets[2]!.bottom - lineHeight,
      rows: new Set(targets.map(({ top }) => Math.round(top))).size,
      contained: targets.every(({ left, right }) => left >= bounds.left && right <= bounds.right),
      wrapsWithinPanel: names.scrollWidth <= names.clientWidth,
      touchExpansion: getComputedStyle(button, '::before').content,
    };
  });
  expect(layout.separators).toBe(syntheticLikers.length - 1);
  expect(layout.firstSeparatorGap).toBeLessThanOrEqual(1);
  expect(layout.longNameCommaOnLastLine).toBe(true);
  expect(layout.contained).toBe(true);
  if (mobile) {
    expect(layout.rows).toBeGreaterThan(1);
    expect(layout.wrapsWithinPanel).toBe(true);
    expect(layout.lineHeightDifference).toBeLessThanOrEqual(1);
    expect(layout.touchExpansion).toBe('none');
  }
}
