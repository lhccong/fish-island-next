import { expect, it } from 'vitest';
import { formatDateTime } from './index';

it.each([
  '2026-05-08T05:50:20.000+00:00',
  '2026-05-08T05:50:20Z',
  '2026-05-08T13:50:20+0800',
  '2026-05-08T13:50:20.123456',
  '2026-05-08 13:50:20',
  String(Date.UTC(2026, 4, 8, 5, 50, 20)),
  String(Date.UTC(2026, 4, 8, 5, 50, 20) / 1000),
])('将 %s 统一显示为北京时间', (value) => {
  expect(formatDateTime(value)).toBe('2026-05-08 13:50:20');
});

it('先换算时区再按所需精度显示，纯日期不补时间', () => {
  const midnight = '2026-12-31T16:00:09.876Z';
  expect(formatDateTime(midnight)).toBe('2027-01-01 00:00:09');
  expect(formatDateTime(midnight, 'minute')).toBe('2027-01-01 00:00');
  expect(formatDateTime(midnight, 'date')).toBe('2027-01-01');
  expect(formatDateTime(' 2024-02-29 ')).toBe('2024-02-29');
  expect(formatDateTime('2026-11-14 08:00')).toBe('2026-11-14 08:00:00');
});

it.each([undefined, null, '', ' ', 'invalid', '2026-02-29', '2026-05-08T25:00:00Z'])(
  '缺失或无效的时间 %s 交给界面提供占位',
  (value) => expect(formatDateTime(value)).toBeNull(),
);
