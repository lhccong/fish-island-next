import type { Run } from './model';

export const seas = [
  { name: '晨光浅湾', crabs: 0.16, sharks: 0.23 },
  { name: '珊瑚迷宫', crabs: 0.32, sharks: 0.2 },
  { name: '疾流海峡', crabs: 0.18, sharks: 0.48 },
  { name: '沉船墓地', crabs: 0.36, sharks: 0.28 },
  { name: '永夜深渊', crabs: 0.26, sharks: 0.42 },
] as const;
export const stagesPerSea = 10;
export const stageCount = seas.length * stagesPerSea;
export const wavesPerRound = 10;
export type Mode = 'campaign' | 'endless';
export type RecordBook = {
  cleared: number;
  best: number;
  endlessWave: number;
  endlessKills: number;
};
export const emptyRecords = (): RecordBook => ({
  cleared: 0,
  best: 0,
  endlessWave: 0,
  endlessKills: 0,
});
export function canPlay(stage: number, cleared: number) {
  return Number.isInteger(stage) && stage >= 1 && stage <= stageCount && stage <= cleared + 1;
}
export function seaFor(stage: number) {
  return seas[Math.floor((stage - 1) / stagesPerSea)]!;
}
export function seaIndex(r: Run) {
  return r.mode === 'endless' ? r.round % seas.length : Math.floor((r.stage - 1) / stagesPerSea);
}
export function difficulty(r: Run) {
  const endless = r.mode === 'endless';
  const step = endless ? r.round : r.stage - 1;
  const sea = seas[seaIndex(r)]!;
  // Each new endless round keeps the build and raises the health floor for the first waves.
  const scale = endless ? 1 + step * 0.9 + step * step * 0.38 : 0.72 + step * 0.015;
  return {
    sea,
    scale,
    bossHp: Math.round(4000 * (endless ? scale : 0.52 + step * 0.023)),
    speed: endless ? Math.min(0.7, step * 0.15) : step * 0.005,
    damage: endless ? step * 4 : Math.floor(step / 10),
  };
}
