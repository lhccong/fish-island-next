import { columns, deal, neighbors, type Mode, type Water } from './board';

export type Round = {
  fish: readonly number[];
  opened: readonly number[];
  buoys: readonly number[];
  started: number | null;
  ended: number | null;
};
export type Save = {
  selected: Water['id'];
  mode: Mode;
  rounds: Record<Mode, Record<Water['id'], Round>>;
};
export interface FishSweepStorage {
  load(): Save | null;
  save(value: Save): void;
}

export function blankRound(): Round {
  return { fish: [], opened: [], buoys: [], started: null, ended: null };
}

export function blankRounds() {
  return { shoal: blankRound(), reef: blankRound(), ocean: blankRound() };
}

export function outcome(round: Round) {
  if (round.ended === null) return round.started === null ? 'ready' : 'playing';
  return round.fish.some((i) => round.opened.includes(i)) ? 'lost' : 'won';
}

export function play(
  round: Round,
  water: Water,
  index: number,
  action: 'scan' | 'mark',
  now: number,
  random: () => number,
  mode: Mode = 'classic',
): Round {
  const size = water.rows * columns;
  if (!Number.isInteger(index) || index < 0 || index >= size || round.ended !== null) return round;
  const marked = round.buoys.includes(index);
  if (action === 'mark') {
    if (mode === 'noGuess' && round.started === null) return round;
    if (round.opened.includes(index) || (!marked && round.buoys.length >= water.fish)) return round;
    return {
      ...round,
      buoys: marked ? round.buoys.filter((i) => i !== index) : [...round.buoys, index],
    };
  }
  if (marked) return round;
  const fish = round.started === null ? deal(water, index, random, mode) : round.fish;
  const opened = new Set(round.opened);
  const pending = [index];
  if (opened.has(index)) {
    const around = neighbors(index, water.rows);
    const count = around.filter((i) => fish.includes(i)).length;
    if (around.filter((i) => round.buoys.includes(i)).length !== count) return round;
    pending.push(...around);
  }

  let hit = false;
  while (pending.length) {
    const cell = pending.pop()!;
    if (opened.has(cell) || round.buoys.includes(cell)) continue;
    opened.add(cell);
    if (fish.includes(cell)) {
      hit = true;
      break;
    }
    const around = neighbors(cell, water.rows);
    if (!around.some((i) => fish.includes(i))) pending.push(...around);
  }
  if (opened.size === round.opened.length) return round;
  const won = !hit && opened.size === size - water.fish;
  const started = round.started ?? now;
  return {
    fish,
    started,
    opened: [...opened],
    buoys: won ? fish : round.buoys,
    ended: hit || won ? Math.max(started, now) : null,
  };
}
