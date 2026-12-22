import type { Tool } from '@/domain/scratch';

export type Brush = { name: string; width: number; height: number; edge: number };
export const brushes: Record<Tool, Brush> = {
  yuan: { name: '一元硬币', width: 1, height: 1, edge: 0 },
  fish: { name: '小鱼干', width: 1.18, height: 0.67, edge: 0 },
  nail: { name: '鼠标指甲', width: 0.42, height: 0.56, edge: 0 },
  badge: { name: '老板的工牌', width: 1.45, height: 0.48, edge: 0.9 },
  shovel: { name: '传说中的金铲铲', width: 1.6, height: 1.12, edge: 0.55 },
};
export function toolImage(tool: Tool) {
  return '/assets/scratch/' + tool + '.svg';
}
