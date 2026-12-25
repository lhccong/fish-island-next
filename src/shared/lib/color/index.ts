export type Rgb = [number, number, number];
export type Hsv = { hue: number; saturation: number; brightness: number };

export function toHex(rgb: Rgb): string {
  return `#${rgb.map((channel) => Math.round(channel).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

export function toRgb(color: string): Rgb {
  return [1, 3, 5].map((offset) => Number.parseInt(color.slice(offset, offset + 2), 16)) as Rgb;
}

export function colorFromHsv({ hue, saturation, brightness }: Hsv): string {
  const channel = (offset: number) => {
    const sector = (offset + hue / 60) % 6;
    return 255 * brightness * (1 - saturation * Math.max(0, Math.min(sector, 4 - sector, 1)));
  };
  return toHex([channel(5), channel(3), channel(1)]);
}

export function colorToHsv(color: string): Hsv {
  const [red, green, blue] = toRgb(color);
  const maximum = Math.max(red, green, blue);
  const span = maximum - Math.min(red, green, blue);
  const sector = !span
    ? 0
    : maximum === red
      ? (green - blue) / span
      : maximum === green
        ? 2 + (blue - red) / span
        : 4 + (red - green) / span;
  return {
    hue: Math.round(sector * 60 + 360) % 360,
    saturation: maximum ? span / maximum : 0,
    brightness: maximum / 255,
  };
}
