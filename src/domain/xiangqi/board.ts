export const columns = 9;
export const rows = 10;
export const squares = Array.from({ length: columns * rows }, (_, index) => index);
export const pieceTypes = [
  'general',
  'advisor',
  'elephant',
  'horse',
  'chariot',
  'cannon',
  'soldier',
] as const;
export type PieceType = (typeof pieceTypes)[number];
export type Side = 'red' | 'black';
export type Variant = 'normal' | 'hidden';
export type Piece = Readonly<{ side: Side; type: PieceType; covered?: PieceType }>;
export type Board = readonly (Piece | null)[];
export type Move = Readonly<{ from: number; to: number }>;

export const sideName = { red: '红方', black: '黑方' };
export const pieceName: Record<Side, Record<PieceType, string>> = {
  red: {
    general: '帥',
    advisor: '仕',
    elephant: '相',
    horse: '馬',
    chariot: '車',
    cannon: '炮',
    soldier: '兵',
  },
  black: {
    general: '將',
    advisor: '士',
    elephant: '象',
    horse: '馬',
    chariot: '車',
    cannon: '砲',
    soldier: '卒',
  },
};
export const otherSide = (side: Side): Side => (side === 'red' ? 'black' : 'red');
export const rowOf = (index: number) => Math.floor(index / columns);
export const colOf = (index: number) => index % columns;
export const validSquare = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= 0 && value < squares.length;
export const isPieceType = (value: unknown): value is PieceType =>
  pieceTypes.some((type) => value === type);

const backRank = [
  'chariot',
  'horse',
  'elephant',
  'advisor',
  'general',
  'advisor',
  'elephant',
  'horse',
  'chariot',
] as const;
const formation = [
  ...backRank.map((type, index) => ({ type, index })),
  { type: 'cannon', index: 19 },
  { type: 'cannon', index: 25 },
  ...[27, 29, 31, 33, 35].map((index) => ({ type: 'soldier' as const, index })),
] as const;
const coveredPieces = formation.flatMap(({ type }) => (type === 'general' ? [] : [type]));
export const coveredCount = (type: PieceType) =>
  coveredPieces.filter((piece) => piece === type).length;

function shuffle(random: () => number): PieceType[] {
  const pieces: PieceType[] = [...coveredPieces];
  for (let index = pieces.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1));
    [pieces[index], pieces[other]] = [pieces[other]!, pieces[index]!];
  }
  return pieces;
}

export function createBoard(
  variant: Variant,
  random = Math.random,
  remoteSide?: Side | 'both',
): Board {
  const board: (Piece | null)[] = squares.map(() => null);
  for (const side of ['black', 'red'] as const) {
    const concealed =
      variant === 'hidden' && side !== remoteSide && remoteSide !== 'both' ? shuffle(random) : [];
    for (const { type, index } of formation) {
      const square = side === 'black' ? index : (rows - 1 - rowOf(index)) * columns + colOf(index);
      board[square] =
        variant === 'hidden' && type !== 'general'
          ? { side, type: concealed.pop() ?? type, covered: type }
          : { side, type };
    }
  }
  return board;
}

export function positionLabel(square: number) {
  return `${rowOf(square) + 1}行${colOf(square) + 1}路`;
}
