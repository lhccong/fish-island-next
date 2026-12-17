import dishes from './food-options.json';

export const meals = ['breakfast', 'lunch', 'dinner', 'night'] as const;
export type Meal = (typeof meals)[number];
export type FoodOptions = Record<Meal, readonly string[]>;
export const defaultFoodOptions: FoodOptions = dishes;

export interface FoodOptionsPort {
  read(): FoodOptions;
  save(options: FoodOptions): void;
}

export function parseFoodOptions(json: string): FoodOptions {
  let value: unknown;
  try {
    value = JSON.parse(json);
  } catch {
    throw new Error('JSON 格式有误，请检查引号、逗号和括号');
  }
  const options = {} as FoodOptions;
  for (const meal of meals) {
    const items: unknown = value && typeof value === 'object' && Reflect.get(value, meal);
    if (!Array.isArray(items)) throw new Error(`请为 ${meal} 提供菜名数组`);
    options[meal] = items.map((name: unknown) => {
      if (typeof name !== 'string' || !name.trim() || /[\r\n]/.test(name.trim()))
        throw new Error(`${meal} 的每道菜都要填写单行菜名`);
      return name.trim();
    });
  }
  return options;
}

export function foodChoices(options: FoodOptions, meal: Meal | 'all') {
  return meal === 'all' ? meals.flatMap((key) => options[key]) : options[meal];
}

export function pickFood(choices: readonly string[], random: number) {
  return choices[Math.floor(random * choices.length)] ?? '';
}
