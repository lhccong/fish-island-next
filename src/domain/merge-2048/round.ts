export const boardSize = 5;
export const goal = 2048;
export type Direction = 'up' | 'left' | 'down' | 'right';

export interface Round {
  board: readonly number[];
  score: number;
  moves: number;
  goalAcknowledged: boolean;
}

interface TileSource {
  index: number;
  value: number;
}

export interface TurnMotion {
  spawned: number;
  arrivals: readonly { to: number; sources: readonly TileSource[] }[];
}

type Random = () => number;

function spawn(board: number[], random: Random): number {
  const empty = board.flatMap((value, index) => (value === 0 ? [index] : []));
  const index = empty[Math.floor(random() * empty.length)]!;
  board[index] = random() < 0.9 ? 2 : 4;
  return index;
}

export function startRound(random: Random): Round {
  const board = Array<number>(boardSize ** 2).fill(0);
  spawn(board, random);
  spawn(board, random);
  return { board, score: 0, moves: 0, goalAcknowledged: false };
}

export function roundStatus({ board, goalAcknowledged }: Round) {
  if (!goalAcknowledged && board.some((value) => value >= goal)) return 'goal';
  const canMove = board.some((value, index) => {
    const nextColumn = index % boardSize < boardSize - 1;
    return (
      value === 0 ||
      (nextColumn && value === board[index + 1]) ||
      value === board[index + boardSize]
    );
  });
  return canMove ? 'playing' : 'over';
}

function lineIndex(direction: Direction, line: number, offset: number): number {
  switch (direction) {
    case 'left':
      return line * boardSize + offset;
    case 'right':
      return line * boardSize + boardSize - 1 - offset;
    case 'up':
      return offset * boardSize + line;
    case 'down':
      return (boardSize - 1 - offset) * boardSize + line;
  }
}

export function moveRound(round: Round, direction: Direction, random: Random) {
  if (roundStatus(round) !== 'playing') return null;
  const board = Array<number>(boardSize ** 2).fill(0);
  const arrivals: TurnMotion['arrivals'][number][] = [];
  let score = round.score;

  for (let line = 0; line < boardSize; line++) {
    const positions = Array.from({ length: boardSize }, (_, offset) =>
      lineIndex(direction, line, offset),
    );
    const sources = positions
      .map((index) => ({ index, value: round.board[index]! }))
      .filter(({ value }) => value !== 0);
    let output = 0;
    for (let input = 0; input < sources.length; input++) {
      const to = positions[output++]!;
      const source = sources[input]!;
      const next = sources[input + 1];
      const { value } = source;
      if (next && value === next.value) {
        board[to] = value * 2;
        score += value * 2;
        arrivals.push({ to, sources: [source, next] });
        input++;
      } else {
        board[to] = value;
        if (source.index !== to) arrivals.push({ to, sources: [source] });
      }
    }
  }

  if (board.every((value, index) => value === round.board[index])) return null;
  const spawned = spawn(board, random);
  return {
    round: { ...round, board, score, moves: round.moves + 1 },
    motion: { spawned, arrivals },
  };
}
