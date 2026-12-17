import { describe, expect, it } from 'vitest';
import { defaultFoodOptions, foodChoices, meals, parseFoodOptions, pickFood } from './food';

describe('今天吃什么', () => {
  it('保留旧版四餐菜式和全部模式每个条目的抽中机会', () => {
    expect(meals.map((meal) => foodChoices(defaultFoodOptions, meal).length)).toEqual([
      30, 31, 31, 31,
    ]);
    const all = foodChoices(defaultFoodOptions, 'all');
    expect(all).toHaveLength(123);
    expect(pickFood(all, 0)).toBe('豆浆油条');
    expect(pickFood(all, 0.999)).toBe('马来西亚炒粿条');
    expect(all.filter((item) => item === '牛肉面')).toHaveLength(2);
  });

  it('兼容本机菜谱，允许单餐留空且不抽取其他餐次', () => {
    const options = parseFoodOptions('{"breakfast":[],"lunch":[" 饺子 "],"dinner":[],"night":[]}');
    expect(foodChoices(options, 'all')).toEqual(['饺子']);
    expect(pickFood(foodChoices(options, 'night'), 0.5)).toBe('');
  });

  it.each([
    '{',
    'null',
    '{}',
    '[]',
    ...[5, [''], [null], ['一\n二'], [{}]].map((night) =>
      JSON.stringify({ ...defaultFoodOptions, night }),
    ),
  ])('拒绝格式损坏、餐次缺失及非法菜名 %#', (invalid) => {
    expect(() => parseFoodOptions(invalid)).toThrow();
  });
});
