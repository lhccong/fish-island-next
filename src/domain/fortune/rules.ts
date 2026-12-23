import { leisureSigns } from './leisure';
import { workSigns } from './work';
import type { FortuneSave } from './storage';

const signs = [...workSigns, ...leisureSigns];
export const fortuneCount = signs.length;

export function dayKey(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function isFortuneSave(value: unknown): value is FortuneSave {
  if (!value || typeof value !== 'object' || !('day' in value) || !('index' in value)) return false;
  const { day, index } = value;
  return (
    typeof day === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    Number.isFinite(Date.parse(day)) &&
    new Date(day).toISOString().slice(0, 10) === day &&
    typeof index === 'number' &&
    Number.isInteger(index) &&
    index >= 0 &&
    index < fortuneCount
  );
}

export function drawFortune(
  day: string,
  previous: FortuneSave | null,
  random: () => number,
): FortuneSave {
  if (!previous) return { day, index: Math.floor(random() * fortuneCount) };
  // 按本地日历标签计算日差，避免夏令时影响。17 与 60 互质，走满一轮才重复。
  const days = (Date.parse(day) - Date.parse(previous.day)) / 86_400_000;
  const position = previous.index + days * 17;
  return { day, index: ((position % fortuneCount) + fortuneCount) % fortuneCount };
}

export function readFortune(index: number) {
  return signs[index]!;
}
