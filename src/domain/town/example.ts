import { permitsFor } from './permits';
import { startTown } from './town';
import { legacyLocations } from './land';
import type { Town, Kind, Site } from './catalog';
export function originalTown(now: number): Town {
  const initial: (Kind | null)[] = [
    'farm',
    null,
    'inn',
    'cafe',
    null,
    'cafe',
    'market',
    'mill',
    'farm',
    null,
    'garden',
    'factory',
  ];
  const sites = initial.map(
    (kind, i): Site | null =>
      kind && {
        ...legacyLocations[i]!,
        kind,
        level: 1,
        branch: null,
        worker: i === 0 ? 0 : i === 5 ? 1 : null,
      },
  );
  return { ...startTown(now), coins: 600, sites, ...permitsFor(sites) };
}
