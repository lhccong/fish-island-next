import { apiFetch } from '@/infrastructure/http';
import type { Entry, RankingPort } from '@/domain/game-ranking';

function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value))
    throw new Error('invalid response');
  return value as Record<string, unknown>;
}
function integer(value: unknown, min = 1) {
  const n = typeof value === 'string' && /^-?\d+$/.test(value) ? Number(value) : value;
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < min)
    throw new Error('invalid number');
  return n;
}
function entry(value: unknown, duplicates: Map<string, number>): Entry {
  const { place, nickname, score, mine } = object(value);
  if (typeof nickname !== 'string' || !nickname.trim() || typeof mine !== 'boolean')
    throw new Error('invalid entry');
  const identity = JSON.stringify([nickname, score, mine]);
  const ordinal = (duplicates.get(identity) ?? 0) + 1;
  duplicates.set(identity, ordinal);
  return { id: identity + ordinal, place: integer(place), nickname, score: integer(score), mine };
}

export function createRankingClient(base: string): RankingPort {
  const root = base.replace(/\/+$/, '') + '/api/ranking/game/';
  async function request(path: string, signal: AbortSignal, data?: object): Promise<unknown> {
    const response = await apiFetch(root + path, {
      credentials: 'include',
      cache: 'no-store',
      includeSession: true,
      signal,
      ...(data
        ? {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(data),
          }
        : {}),
    });
    if (!response.ok) throw new Error('ranking unavailable');
    const envelope = object(await response.json());
    signal.throwIfAborted();
    if (envelope.code !== 0)
      throw new Error(envelope.code === 40000 ? 'rejected' : 'ranking unavailable');
    return envelope.data;
  }
  return {
    async list(game, signal) {
      const rows = await request(game, signal);
      if (!Array.isArray(rows) || rows.length > 50) throw new Error('invalid list');
      const duplicates = new Map<string, number>();
      return rows.map((row) => entry(row, duplicates));
    },
    async start(game, signal) {
      const { roundId, seed } = object(await request(game + '/start', signal, {}));
      if (typeof roundId !== 'string' || !/^[\da-f-]{36}$/i.test(roundId))
        throw new Error('invalid round');
      return { roundId, seed: integer(seed, -2147483648) };
    },
    async finish(game, roundId, moves, signal) {
      return integer(await request(game + '/finish', signal, { roundId, moves }));
    },
  };
}
