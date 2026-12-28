import { buildingSize, landscapes, plans, world, type VisitedTown } from '@/domain/town';
import { BuildingArt } from './BuildingArt';
import { CameraControls } from './CameraControls';
import { Sprite } from './Scenery';
import { useCamera } from './useCamera';
import { Terrain } from './Village';
import map from './Map.module.css';
import styles from './TownFriends.module.css';

const arrows: Record<string, [number, number]> = {
  ArrowUp: [0, -60],
  ArrowDown: [0, 60],
  ArrowLeft: [-60, 0],
  ArrowRight: [60, 0],
};
export function VisitMap({ town }: { town: VisitedTown }) {
  const { sites, roads, scenery, fences } = town;
  const focus = sites[0] ?? scenery[0] ?? roads[0] ?? fences[0];
  const camera = useCamera(focus);
  const { root, view, events, screen, pan } = camera;
  const origin = screen({ x: 0, y: 0 });
  return (
    <>
      <div
        ref={root}
        tabIndex={0}
        role="group"
        aria-label="好友小镇地图"
        className={map.map + ' ' + styles.map}
        data-zoom={view.scale.toFixed(3)}
        data-camera={Math.round(view.x) + ',' + Math.round(view.y)}
        {...events}
        onKeyDown={(e) => {
          const delta = arrows[e.key];
          if (delta) {
            e.preventDefault();
            pan(...delta);
          }
        }}
      >
        <div
          className={map.world}
          style={{
            width: world.width,
            height: world.height,
            transform:
              'translate(' + origin.left + 'px,' + origin.top + 'px) scale(' + view.scale + ')',
          }}
        >
          <Terrain sites={sites} roads={roads} fences={fences} />
          {scenery.map((item) => {
            const { width, height, name } = landscapes[item.kind];
            return (
              <span
                key={item.x + ',' + item.y}
                className={styles.piece}
                role="img"
                aria-label={name}
                style={{ left: item.x, top: item.y, width, height }}
              >
                <Sprite kind={item.kind} />
              </span>
            );
          })}
          {sites.map((site) => (
            <span
              key={site.x + ',' + site.y}
              className={styles.piece}
              role="img"
              aria-label={plans[site.kind].name}
              style={{ left: site.x, top: site.y, width: buildingSize, height: buildingSize }}
            >
              <BuildingArt kind={site.kind} facing={site.facing} />
            </span>
          ))}
        </div>
      </div>
      <div className={styles.controls}>
        <CameraControls camera={camera} />
        {!focus && <span>好友还没开始布置小镇</span>}
      </div>
    </>
  );
}
