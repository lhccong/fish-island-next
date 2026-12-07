import {
  coveredCount,
  createBoard,
  isPieceType,
  playTurn,
  validSquare,
  type LocalRound,
  type StoragePort,
} from '@/domain/xiangqi';

const key = 'fish-island:xiangqi';

function record(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('存档格式无效');
  return input as Record<string, unknown>;
}

function decode(input: unknown): LocalRound {
  const { version, mode, variant, side, concealed, moves } = record(input);
  if (
    version !== 1 ||
    (mode !== 'local' && mode !== 'computer') ||
    (variant !== 'normal' && variant !== 'hidden') ||
    (side !== 'red' && side !== 'black') ||
    !Array.isArray(moves) ||
    moves.length > 4096
  )
    throw new Error('存档格式无效');
  const pools = record(concealed);
  const counts = { red: new Map<string, number>(), black: new Map<string, number>() };
  const initial = createBoard(variant, () => 0).map((piece, index) => {
    if (!piece?.covered) return piece;
    const type = pools[index];
    if (!isPieceType(type)) throw new Error('暗子无效');
    const tally = counts[piece.side];
    const count = (tally.get(type) ?? 0) + 1;
    if (count > coveredCount(type)) throw new Error('暗子数目无效');
    tally.set(type, count);
    return { ...piece, type };
  });
  let round: LocalRound = { mode, variant, side, initial, turns: [] };
  for (const entry of moves) {
    const { from, to } = record(entry);
    if (!validSquare(from) || !validSquare(to)) throw new Error('着法无效');
    const next = playTurn(round, { from, to });
    if (next === round) throw new Error('着法无效');
    round = next;
  }
  return round;
}

export function createXiangqiStorage(
  storage: () => Pick<Storage, 'getItem' | 'setItem'>,
): StoragePort {
  return {
    read() {
      const raw = storage().getItem(key);
      if (!raw) return null;
      if (raw.length > 150000) throw new Error('存档过大');
      return decode(JSON.parse(raw));
    },
    write(round) {
      const { mode, variant, side, initial, turns } = round;
      const concealed = Object.fromEntries(
        initial.flatMap((piece, index) => (piece?.covered ? [[index, piece.type]] : [])),
      );
      storage().setItem(
        key,
        JSON.stringify({
          version: 1,
          mode,
          variant,
          side,
          concealed,
          moves: turns.map(({ move }) => move),
        }),
      );
    },
  };
}
