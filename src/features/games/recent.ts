export const catalogGames = [
  'town',
  'jade',
  'survivor',
  'bubbles',
  'matchThree',
  'huarong',
  'snake',
  'fishSweep',
  'solitaire',
  'fortune',
  'scratch',
  '2048',
  'farm',
  'life',
  'dark-room',
  'stock',
  'gomoku',
  'xiangqi',
  'undercover',
  'draw',
  'landlords',
] as const;
export type CatalogGame = (typeof catalogGames)[number];
export function readRecentGames() {
  const read = (game: CatalogGame) => {
    try {
      return localStorage.getItem(`fish-island:recent-${game}`) === 'true';
    } catch {
      return false;
    }
  };
  return Object.fromEntries(catalogGames.map((game) => [game, read(game)])) as Record<
    CatalogGame,
    boolean
  >;
}
