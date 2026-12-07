export const boardSize = 5;
export const goal = 2048;
export type Direction = 'up' | 'left' | 'down' | 'right';

export interface Round {
  board: readonly number[];
  score: number;
  moves: number;
  goalAcknowledged: boolean;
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
  const merged: number[] = [];
  let score = round.score;

  for (let line = 0; line < boardSize; line++) {
    const positions = Array.from({ length: boardSize }, (_, offset) =>
      lineIndex(direction, line, offset),
    );
    const values = positions.map((index) => round.board[index]!).filter((value) => value !== 0);
    let output = 0;
    for (let input = 0; input < values.length; input++) {
      const index = positions[output++]!;
      const value = values[input]!;
      if (value === values[input + 1]) {
        board[index] = value * 2;
        score += value * 2;
        merged.push(index);
        input++;
      } else {
        board[index] = value;
      }
    }
  }

  if (board.every((value, index) => value === round.board[index])) return null;
  const spawned = spawn(board, random);
  return { round: { ...round, board, score, moves: round.moves + 1 }, spawned, merged };
}
