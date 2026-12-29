import { Star } from 'lucide-react';
import { buildingSize, people, siteName, type Town } from '@/domain/town';
import { BuildingArt } from './BuildingArt';
import type { Grab } from './useGrab';
import type { useCamera } from './useCamera';
import styles from './Map.module.css';
export function MapBuildings({
  town,
  selected,
  disabled,
  placing,
  relocating,
  grab,
  camera,
  onChoose,
}: {
  town: Town;
  selected: number;
  disabled: boolean;
  placing: boolean;
  relocating: number | null;
  grab: Grab;
  camera: ReturnType<typeof useCamera>;
  onChoose: (plot: number) => void;
}) {
  const { screen, reveal } = camera;
  const size = buildingSize * camera.view.scale;
  return town.sites.map((site, i) => {
    if (!site) return null;
    const label =
      i +
      1 +
      ' 号 · ' +
      siteName(site) +
      (site.worker === null ? '' : ' · ' + people[site.worker]!.name);
    return (
      <button
        type="button"
        key={i}
        className={styles.building}
        style={{
          ...screen({ x: site.x - buildingSize / 2, y: site.y - buildingSize / 2 }),
          width: size,
          height: size,
        }}
        disabled={disabled}
        {...(!placing && !disabled ? grab.bind({ type: 'building', kind: site.kind, id: i }) : {})}
        data-relocating={relocating === i || undefined}
        aria-label={label}
        aria-pressed={selected === i}
        title={label}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) reveal(site);
        }}
        onClick={() => {
          reveal(site);
          onChoose(i);
        }}
      >
        <BuildingArt
          kind={site.kind}
          facing={site.facing}
          marker={selected === i && relocating !== i}
        />
        {site.branch && <Star size={14} fill="currentColor" aria-hidden />}
      </button>
    );
  });
}
