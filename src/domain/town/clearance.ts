import type { Town } from './catalog';
import { boundary, landscapes, type Decor, type Point } from './land';

// Older account servers still validate the larger, pre-grid footprints.
// Only rank new autonomous placements with these margins. Never move existing pieces.
function near(a: Point, b: Point, width: number, height: number) {
  return Math.abs(a.x - b.x) < width && Math.abs(a.y - b.y) < height;
}

function nearDecor(p: Point, decor: Decor, width: number, height: number) {
  const size = landscapes[decor.kind];
  const w = decor.kind === 'pine' ? 38 : Math.max(42, size.width);
  const h = decor.kind === 'pine' ? 52 : Math.max(48, size.height);
  return near(p, decor, (width + w) / 2, (height + h) / 2);
}

function nearRoad(site: Point, road: Point) {
  return Math.abs(site.x - road.x) < 37 && road.y - site.y > -36 && road.y - site.y < 28;
}

export function crowded(town: Town, streets: Point[], at: Point) {
  return (
    boundary(at, 52, 52) ||
    town.sites.some((s) => s && near(at, s, 60, 54)) ||
    town.scenery.some((d) => nearDecor(at, d, 60, 68)) ||
    streets.some((p) => nearRoad(at, p)) ||
    town.fences.some((f) => {
      const horizontal = f.axis === 'x';
      const mid = { x: f.x + (horizontal ? 12 : 0), y: f.y + (horizontal ? 0 : 12) };
      return near(at, mid, horizontal ? 42 : 30, horizontal ? 38 : 26);
    })
  );
}

export function avoidRoad(sites: Town['sites'], scenery: Decor[]) {
  return (p: Point) =>
    sites.some((s) => s && nearRoad(s, p)) || scenery.some((d) => nearDecor(p, d, 22, 22));
}
