export const columns = 7;
export const waters = [
  { id: 'shoal', name: '浅滩', rows: 7, fish: 7 },
  { id: 'reef', name: '珊瑚礁', rows: 8, fish: 11 },
  { id: 'ocean', name: '深海', rows: 9, fish: 15 },
] as const;
export type Water = (typeof waters)[number];
export type Mode = 'classic' | 'noGuess';

function adjacentCells(index: number, rows: number) {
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

const adjacency = new Map(
  waters.map(({ rows }) => [
    rows,
    Array.from({ length: rows * columns }, (_, i) => adjacentCells(i, rows)),
  ]),
);

export function neighbors(index: number, rows: Water['rows']): readonly number[] {
  return adjacency.get(rows)![index]!;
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

// Only read a clue after its cell has been proved safe.
export function canSolve(water: Water, first: number, fish: readonly number[]) {
  const size = water.rows * columns;
  const clues = new Map<number, number>();
  const marked = new Set<number>();
  const occupied = new Set(fish);
  function reveal(index: number) {
    let count = 0;
    for (const i of neighbors(index, water.rows)) if (occupied.has(i)) count++;
    clues.set(index, count);
  }
  if (fish.includes(first)) return false;
  reveal(first);
  if (clues.get(first) !== 0) return false;
  const unknown: number[] = [];
  while (clues.size < size - water.fish) {
    const known = clues.size + marked.size;
    for (const [cell, count] of clues) {
      unknown.length = 0;
      let remaining = count;
      for (const i of neighbors(cell, water.rows)) {
        if (marked.has(i)) remaining--;
        else if (!clues.has(i)) unknown.push(i);
      }
      if (remaining === 0) unknown.forEach(reveal);
      else if (remaining === unknown.length) unknown.forEach((i) => marked.add(i));
    }
    if (known === clues.size + marked.size) return false;
  }
  return true;
}

// Each layout works for every start in the upper-left quadrant, including the centre.
const fallback = {
  shoal: [13, 20, 27, 33, 36, 41, 42],
  reef: [6, 13, 19, 20, 35, 40, 43, 47, 51, 52, 53],
  ocean: [5, 6, 12, 33, 40, 49, 51, 53, 54, 55, 58, 59, 60, 61, 62],
};

export function deal(water: Water, first: number, random: () => number, mode: Mode) {
  if (mode === 'classic') return scatter(water, first, random);
  for (let attempt = 0; attempt < 384; attempt++) {
    const fish = scatter(water, first, random);
    if (canSolve(water, first, fish)) return fish;
  }
  return fallbackLayout(water, first);
}

export function fallbackLayout(water: Water, first: number) {
  const flipX = first % columns >= columns / 2;
  const flipY = Math.floor(first / columns) >= water.rows / 2;
  return fallback[water.id].map((i) => {
    const x = i % columns;
    const y = Math.floor(i / columns);
    return (flipY ? water.rows - 1 - y : y) * columns + (flipX ? columns - 1 - x : x);
  });
}
