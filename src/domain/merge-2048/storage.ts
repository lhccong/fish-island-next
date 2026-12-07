import type { Round } from './round';

export interface SavedGame {
  round: Round;
  bestScore: number;
}

export type StorageNotice = 'invalid' | 'unavailable' | null;

export interface Merge2048Storage {
  load(): { saved: SavedGame | null; bestScore: number; notice: StorageNotice };
  save(game: SavedGame): StorageNotice;
}
