import { toHex, toRgb, type Rgb } from '@/shared/lib/color';
export { colorFromHsv, colorToHsv, type Hsv } from '@/shared/lib/color';

export function normalizeTodoColor(value: string | undefined): string | undefined {
  const color = value?.trim();
  if (!color) return;
  if (/^#[\da-f]{6}$/i.test(color)) return color.toUpperCase();
  const rgb = /^rgb\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*\)$/i.exec(color);
  if (rgb) {
    const channels = rgb.slice(1).map(Number) as Rgb;
    if (channels.every((channel) => channel <= 255)) return toHex(channels);
  }
}

export function todoColorStyle(value: string | undefined) {
  const backgroundColor = normalizeTodoColor(value);
  if (!backgroundColor) return;
  const linear = (byte: number) => {
    const channel = byte / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  };
  const [red, green, blue] = toRgb(backgroundColor);
  const luminance = 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
  return { backgroundColor, color: luminance >= Math.sqrt(0.0525) - 0.05 ? '#000' : '#fff' };
}
