import { defaultFoodOptions, parseFoodOptions, type FoodOptionsPort } from '@/domain/account-tools';

const key = 'foodOptions';

export const foodStorage: FoodOptionsPort = {
  read() {
    const saved = localStorage.getItem(key);
    return saved === null ? defaultFoodOptions : parseFoodOptions(saved);
  },
  save(options) {
    const json = JSON.stringify(options);
    if (json === JSON.stringify(defaultFoodOptions)) localStorage.removeItem(key);
    else localStorage.setItem(key, json);
  },
};
