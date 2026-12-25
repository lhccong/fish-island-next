import { dock, fenceStep, roadStep, shore, world } from '@/domain/town';
import styles from './Map.module.css';

// Draw only the land rows. The world layer already follows every camera transform.
function gridLines(step: number, origin: { x: number; y: number }) {
  const segments: string[] = [];
  const half = step / 2;
  for (let y = origin.y % step; y < world.height; y += step) {
    for (let x = origin.x % step; x < world.width; x += step) {
      if (shore({ x, y }) < half) continue;
      const left = x - half,
        top = y - half;
      segments.push('M' + left + ' ' + (top + step) + 'v-' + step + 'h' + step);
      if (shore({ x: x + step, y }) < half) segments.push('v' + step);
      if (shore({ x, y: y + step }) < half)
        segments.push('M' + left + ' ' + (top + step) + 'h' + step);
    }
  }
  return segments.join('');
}
// Roads occupy cells. Fences run along their own grid edges.
const lines = {
  tiles: gridLines(roadStep, dock),
  fences: gridLines(fenceStep, { x: fenceStep / 2, y: fenceStep / 2 }),
};
export type GridMode = keyof typeof lines;
export function BuildGrid({ mode }: { mode: GridMode }) {
  return (
    <svg
      data-build-grid={mode}
      className={styles.grid}
      aria-hidden="true"
      viewBox={'0 0 ' + world.width + ' ' + world.height}
    >
      <path vectorEffect="non-scaling-stroke" d={lines[mode]} />
    </svg>
  );
}
