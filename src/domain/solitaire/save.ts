import type { Board } from './rules';

export const undoLimit = 50;
export interface SolitaireSave {
  version: 1;
  board: Board;
  history: readonly Board[];
}
export interface SolitaireStorage {
  load(): SolitaireSave | null;
  save(value: SolitaireSave): void;
}
