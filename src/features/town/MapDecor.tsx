import { BuildingArt } from './BuildingArt';
import { buildingSize, landscapes, type Facing, type Town } from '@/domain/town';
import type { Grab } from './useGrab';
import type { useCamera } from './useCamera';
import { Sprite } from './Scenery';
import styles from './Map.module.css';
type Camera = ReturnType<typeof useCamera>;
export function MapDecor({
  camera,
  grab,
  town,
  disabled,
  active,
  select,
}: {
  camera: Camera;
  grab: Grab;
  town: Town;
  disabled: boolean;
  active: number | null;
  select: (id: number) => void;
}) {
  return town.scenery.map((item, id) => {
    const spec = landscapes[item.kind];
    const s = camera.view.scale;
    return (
      <button
        type="button"
        key={id}
        className={styles.decor}
        disabled={disabled}
        aria-label={spec.name + ' ' + (id + 1)}
        aria-pressed={active === id}
        style={{
          ...camera.screen({ x: item.x - spec.width / 2, y: item.y - spec.height / 2 }),
          width: spec.width * s,
          height: spec.height * s,
        }}
        {...(!disabled ? grab.bind({ type: 'nature', kind: item.kind, id }) : {})}
        onFocus={(e) => {
          if (e.currentTarget.matches(':focus-visible')) camera.reveal(item);
        }}
        onClick={() => select(id)}
      >
        <Sprite kind={item.kind} />
      </button>
    );
  });
}
export function DragPreview({
  facing,
  camera,
  ghost,
}: {
  facing: Facing;
  camera: Camera;
  ghost: Grab['ghost'];
}) {
  if (!ghost) return null;
  const { at, piece, reason } = ghost;
  const spec =
    piece.type === 'building'
      ? { width: buildingSize, height: buildingSize }
      : landscapes[piece.kind];
  return (
    <span
      aria-hidden
      className={styles.drag}
      data-invalid={!!reason}
      style={{
        ...camera.screen(at),
        width: spec.width * camera.view.scale,
        height: spec.height * camera.view.scale,
      }}
    >
      {piece.type === 'building' ? (
        <BuildingArt kind={piece.kind} facing={facing} marker />
      ) : (
        <Sprite kind={piece.kind} />
      )}
    </span>
  );
}
