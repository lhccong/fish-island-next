import type { Cell, Kind, Offer } from './tickets';

export type Receipt = { id: number; kind: Kind; reward: number; cost: number; day: string };
export type ScratchState = {
  balance: number;
  total: number;
  count: number;
  free: boolean;
  today: string;
  catalog: Record<Kind, Offer>;
  history: Receipt[];
  ticket: (Receipt & { cells: Cell[]; done: boolean; marks: string[] }) | null;
};
export type Action =
  { type: 'issue'; id: number; kind: Kind; cost: number } | { type: 'settle'; id: number };
export const toolKeys = ['yuan', 'fish', 'nail', 'badge', 'shovel'] as const;
export type Tool = (typeof toolKeys)[number];
export interface ScratchPort {
  readTool(): Tool;
  saveTool(tool: Tool): void;
  request(action: Action | null, signal: AbortSignal): Promise<ScratchState>;
  saveMarks(id: number, marks: string[] | null): boolean;
}
export function price(game: ScratchState, kind: Kind) {
  return kind === 'sea' && game.free ? 0 : game.catalog[kind].price;
}
export function changeLabel(receipt: Receipt) {
  if (!receipt.cost && !receipt.reward) return '积分无变化';
  const net = receipt.reward - receipt.cost;
  return net === 0 ? '回本' : (net > 0 ? '净赚 ' + net : '净亏 ' + -net) + ' 分';
}
