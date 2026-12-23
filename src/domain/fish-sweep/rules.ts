export const columns = 7;
export const waters = [
  { id: 'shoal', name: '浅滩', rows: 7, fish: 7 },
  { id: 'reef', name: '珊瑚礁', rows: 8, fish: 11 },
  { id: 'ocean', name: '深海', rows: 9, fish: 15 },
] as const;
export type Water = (typeof waters)[number];
export type Round = {
  fish: readonly number[];
  opened: readonly number[];
  buoys: readonly number[];
  started: number | null;
  ended: number | null;
};
export type Save = { selected: Water['id']; rounds: Record<Water['id'], Round> };
export interface FishSweepStorage {
  load(): Save | null;
  save(value: Save): void;
}

export function blankRound(): Round {
  return { fish: [], opened: [], buoys: [], started: null, ended: null };
}

export function neighbors(index: number, rows: number) {
  const row = Math.floor(index / columns);
  const col = index % columns;
  const cells: number[] = [];
  for (let r = Math.max(0, row - 1); r <= Math.min(rows - 1, row + 1); r++) {
    for (let c = Math.max(0, col - 1); c <= Math.min(columns - 1, col + 1); c++) {
      const cell = r * columns + c;
      if (cell !== index) cells.push(cell);
    }
  }
  return cells;
}

function scatter(water: Water, first: number, random: () => number) {
  const safe = new Set([first, ...neighbors(first, water.rows)]);
  const pool = Array.from({ length: water.rows * columns }, (_, i) => i).filter(
    (i) => !safe.has(i),
  );
  return Array.from(
    { length: water.fish },
    () => pool.splice(Math.floor(random() * pool.length), 1)[0]!,
  );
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
): Round {
  const size = water.rows * columns;
  if (!Number.isInteger(index) || index < 0 || index >= size || round.ended !== null) return round;
  const marked = round.buoys.includes(index);
  if (action === 'mark') {
    if (round.opened.includes(index) || (!marked && round.buoys.length >= water.fish)) return round;
    return {
      ...round,
      buoys: marked ? round.buoys.filter((i) => i !== index) : [...round.buoys, index],
    };
  }
  if (marked) return round;
  const fish = round.started === null ? scatter(water, index, random) : round.fish;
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
