import { describe, expect, it } from 'vitest';
import { defaultSponsorAmount, lotteryAmountError, parseLotteryNumbers } from './index';

describe('lottery entry', () => {
  it('allows an optional positive sponsor amount within decimal(15,2)', () => {
    for (const value of [null, defaultSponsorAmount, '0.01', '12.50', '100', '9999999999999.99'])
      expect(lotteryAmountError(value)).toBe('');
    for (const value of ['', '0', '0.00', '-1', '0.001', '2.', '1e1', '10000000000000'])
      expect(lotteryAmountError(value)).toBeTruthy();
  });
  it('preserves the input ranking, normalizing different separators and padding', () => {
    expect(parseLotteryNumbers(' 7、02，8,3  6\n1 ', 8)).toEqual({
      numbers: [7, 2, 8, 3, 6, 1],
      error: '',
    });
    expect(parseLotteryNumbers('', 8)).toEqual({ numbers: [], error: '' });
  });
  it('rejects duplicate, invalid, out of range and excess numbers', () => {
    for (const value of ['1 01', '0', '-1', '2.5', '9', '1e0', '1号', ',2']) {
      expect(parseLotteryNumbers(value, 8).error).toBeTruthy();
    }
    const values = Array.from({ length: 100 }, (_, i) => i + 1).join(',');
    expect(parseLotteryNumbers(values, 101).numbers).toHaveLength(100);
    expect(parseLotteryNumbers(values + ',101', 101).error).toContain('100');
  });
});
