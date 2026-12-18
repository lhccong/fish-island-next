export const treasureSites = [
  { id: 'grove', name: '椰林', x: 22, y: 50 },
  { id: 'brook', name: '礁石', x: 74, y: 50 },
  { id: 'path', name: '沙滩', x: 70, y: 69 },
  { id: 'flowers', name: '花丛', x: 20, y: 74 },
  { id: 'clearing', name: '浅滩', x: 45, y: 74 },
] as const;
export type TreasureSiteId = (typeof treasureSites)[number]['id'];
export interface TreasureState {
  serverNow: number;
  resetAt: number;
  nextAvailableAt: number;
  used: number;
  active: { id: string; siteId: TreasureSiteId; readyAt: number } | null;
  lastReward: { id: string; siteId: TreasureSiteId; points: number } | null;
}
export interface TreasurePort {
  treasureStatus(signal: AbortSignal): Promise<TreasureState>;
  startTreasure(siteId: TreasureSiteId, signal: AbortSignal): Promise<TreasureState>;
  finishTreasure(id: string, signal: AbortSignal): Promise<TreasureState>;
}
