import { expect, type Locator } from '@playwright/test';

export async function assertTilePalette(tiles: Locator, levels: number) {
  const colors = await tiles.evaluateAll((elements) => {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d')!;
    const rgb = (color: string) => {
      context.fillStyle = color;
      context.fillRect(0, 0, 1, 1);
      return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3);
    };
    const luminance = (color: number[]) =>
      color.reduce((sum, byte, index) => {
        const channel = byte / 255;
        const linear = channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
        return sum + [0.2126, 0.7152, 0.0722][index]! * linear;
      }, 0);
    return elements.map((element) => {
      const style = getComputedStyle(element);
      const background = rgb(style.backgroundColor);
      const a = luminance(background);
      const b = luminance(rgb(style.color));
      return {
        level: Number(element.getAttribute('data-level')),
        background,
        contrast: (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05),
      };
    });
  });

  for (const color of colors)
    expect(color.contrast, `tile level ${color.level}`).toBeGreaterThanOrEqual(4.5);
  const ordered = [...new Map(colors.map((color) => [color.level, color.background])).entries()]
    .sort(([a], [b]) => a - b)
    .map(([, color]) => color);
  expect(ordered).toHaveLength(levels);
  expect(new Set(ordered.map((color) => color.join(','))).size).toBe(levels);
  for (let i = 1; i < ordered.length; i++) {
    expect(
      Math.hypot(...ordered[i]!.map((value, channel) => value - ordered[i - 1]![channel]!)),
    ).toBeGreaterThanOrEqual(30);
  }
}
