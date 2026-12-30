const shanghai = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'Asia/Shanghai',
  dateStyle: 'short',
  timeStyle: 'medium',
  hourCycle: 'h23',
});

// 旧接口省略时区时使用北京时间。带偏移量的记录保留其实际时刻。
export function parseServerDate(value: string | null | undefined): Date | null {
  const text = value?.trim();
  if (!text) return null;
  if (/^\d{10}(\d{3})?$/.test(text)) {
    return new Date(Number(text) * (text.length === 10 ? 1000 : 1));
  }
  const match =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)(Z|[+-]\d{2}:?\d{2})?)?$/i.exec(
      text,
    );
  if (!match) return null;
  const [, day, clock = '00:00', zone = '+08:00'] = match;
  // Date 会把 2 月 30 日等越界日期自动进位。
  const calendar = new Date(day!);
  if (!Number.isFinite(calendar.getTime()) || !calendar.toISOString().startsWith(day!)) return null;
  const date = new Date(day + 'T' + clock + zone.replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return Number.isFinite(date.getTime()) ? date : null;
}

export function formatDateTime(
  value: string | null | undefined,
  precision: 'date' | 'minute' | 'second' = 'second',
): string | null {
  const date = parseServerDate(value);
  if (!date) return null;
  const formatted = shanghai.format(date);
  if (precision === 'date' || /^\d{4}-\d{2}-\d{2}$/.test(value!.trim()))
    return formatted.slice(0, 10);
  return precision === 'minute' ? formatted.slice(0, 16) : formatted;
}
