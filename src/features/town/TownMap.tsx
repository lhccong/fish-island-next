import { Settlement } from './Settlement';
import type { TownLife } from './useSimulation';
import { MapBuildings } from './MapBuildings';
import { BuildingArt } from './BuildingArt';
import { useMemo, useState, type ReactNode } from 'react';
import { CameraControls } from './CameraControls';
import { Plus } from 'lucide-react';
import {
  buildingSize,
  buildingSnap,
  roadSnap,
  floodedRoad,
  roadStep,
  fenceStep,
  snap,
  linkDistance,
  type Facing,
  world,
  type Town,
  type Point,
  type Kind,
} from '@/domain/town';
import type { RoadEditorState } from './useRoadEditor';
import type { Grab } from './useGrab';
import { MapDecor, DragPreview } from './MapDecor';
import type { useCamera } from './useCamera';
import { StreetScene } from './StreetScene';
import { streets } from './paths';
import type { useFenceEditor } from './useFenceEditor';
import { Village } from './Village';
import styles from './Map.module.css';

const keys: Record<string, Point> = {
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
};
interface Props {
  additions: Point[] | undefined;
  life: TownLife | null;
  pier: { marker: ReactNode; locate: ReactNode };
  day: number;
  camera: ReturnType<typeof useCamera>;
  grab: Grab;
  decoration: number | null;
  onDecor: (id: number) => void;
  landMode: boolean;
  town: Town;
  selected: number;
  plan: Kind | null;
  facing: Facing;
  grid: boolean;
  at: Point | null;
  invalid: boolean;
  road: RoadEditorState | null;
  fence: ReturnType<typeof useFenceEditor> | null;
  onPlace: (p: Point) => void;
  onChoose: (plot: number) => void;
}
export function TownMap({
  additions,
  life,
  pier,
  day,
  town,
  camera,
  grab,
  decoration,
  onDecor,
  landMode,
  fence,
  road,
  selected,
  plan,
  grid,
  facing,
  at,
  invalid,
  onPlace,
  onChoose,
}: Props) {
  const { root, size: viewport, events, view, screen, target, reveal } = camera;
  const roads = road?.roads ?? town.roads;
  const flood = floodedRoad(town.story, day);
  const closed = flood && roads.find((p) => p.x === flood.x && p.y === flood.y);
  const paths = useMemo(() => streets(town.sites, roads, closed), [town.sites, roads, closed]);
  const pin = road?.anchor ?? fence?.anchor;
  const [aim, setAim] = useState<Point | null>(null);
  const origin = screen({ x: 0, y: 0 });
  const size = buildingSize * view.scale;
  const radius = linkDistance * view.scale;
  const cursor = at ?? town.sites[selected];
  const drag = grab.ghost;
  const project = life?.plan?.command;
  const proposal = !drag && project?.type === 'settle' && town.sites.some(Boolean) ? project : null;
  const dragFacing =
    drag?.piece.type === 'building' && drag.piece.id !== null
      ? (town.sites[drag.piece.id]?.facing ?? 0)
      : 0;
  const preview = useMemo(() => {
    if (drag)
      return drag.piece.type === 'building' && !drag.reason
        ? { ...drag.at, facing: dragFacing }
        : null;
    return plan && !invalid && at ? { ...at, facing } : null;
  }, [at, drag, dragFacing, facing, invalid, plan]);
  return (
    <>
      <div
        className={styles.map}
        ref={root}
        role="group"
        aria-label="小镇地图"
        data-zoom={view.scale.toFixed(3)}
        data-road-preview={road?.plan ? 'true' : undefined}
        data-camera={Math.round(view.x) + ',' + Math.round(view.y)}
        {...events}
      >
        <div
          className={styles.world}
          style={{
            width: world.width,
            height: world.height,
            transform:
              'translate(' + origin.left + 'px,' + origin.top + 'px) scale(' + view.scale + ')',
          }}
        >
          <Village
            additions={additions ?? road?.plan?.added ?? proposal?.added}
            projects={town.story.projects}
            roads={roads}
            paths={paths}
            fences={fence?.fences ?? town.fences}
            sites={town.sites}
            preview={preview}
            grid={fence ? 'fences' : grid || (road && road.tool !== 'pan') ? 'tiles' : null}
            pet={town.pet}
          />
          {closed && (
            <span
              className={styles.flood}
              role="img"
              aria-label="道路积水，午夜恢复"
              style={{ left: closed.x, top: closed.y }}
            >
              ≈
            </span>
          )}
        </div>
        <button
          className={styles.land}
          hidden={!!additions}
          type="button"
          {...road?.handlers}
          data-stroke={road && road.tool !== 'pan' ? 'true' : undefined}
          aria-label={
            road
              ? '选择道路位置'
              : fence
                ? '选择围栏位置'
                : landMode
                  ? '选择景观位置'
                  : '选择建造位置'
          }
          onBlur={() => setAim(null)}
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
          onClick={(e) => {
            if (road) {
              if (!e.detail) road.pick(aim ?? target(e));
              else setAim(null);
              return;
            }
            if (landMode) {
              onPlace(!e.detail && aim ? aim : target(e));
              if (e.detail) setAim(null);
              return;
            }
            if (fence) {
              fence.pick(!e.detail && aim ? aim : target(e));
              if (e.detail) setAim(null);
              return;
            }
            const point = !e.detail && at ? at : target(e);
            reveal(point);
            onPlace(point);
          }}
          onKeyDown={(e) => {
            const dir = keys[e.key];
            if (!dir) return;
            e.preventDefault();
            if (fence || landMode || road) {
              const stride = road ? roadStep : fenceStep;
              const base =
                aim ??
                pin ??
                (decoration === null ? null : town.scenery[decoration]) ??
                (fence ? snap(view) : roadSnap(view));
              const next = {
                x: Math.max(0, Math.min(world.width, base.x + dir.x * stride)),
                y: Math.max(0, Math.min(world.height, base.y + dir.y * stride)),
              };
              reveal(next);
              setAim(next);
              return;
            }
            const current = at ?? buildingSnap(view);
            const stride = roadStep * (e.shiftKey ? 2 : 1);
            const point = {
              x: Math.round(Math.min(world.width, Math.max(0, current.x + dir.x * stride))),
              y: Math.round(Math.min(world.height, Math.max(0, current.y + dir.y * stride))),
            };
            reveal(point);
            onPlace(point);
          }}
        />
        {pin && <span className={styles.pin} style={screen(pin)} aria-hidden />}
        {(fence || landMode || (road && !road.plan)) && aim && (
          <span className={styles.aim} style={screen(aim)} aria-hidden />
        )}
        {cursor && (
          <span
            aria-hidden
            className={styles.range}
            data-invalid={invalid}
            style={{ ...screen(cursor), width: radius * 2, height: radius * 2 }}
          />
        )}
        <MapDecor
          camera={camera}
          grab={grab}
          town={town}
          disabled={!!additions || !!fence || !!plan || !!road}
          active={decoration}
          select={onDecor}
        />
        <MapBuildings
          town={town}
          selected={selected}
          disabled={!!additions || !!fence || !!road}
          placing={!!plan}
          relocating={
            drag?.piece.type === 'building' ? drag.piece.id : plan && at ? selected : null
          }
          grab={grab}
          camera={camera}
          onChoose={onChoose}
        />
        {pier.marker}
        <StreetScene
          day={day}
          paths={paths}
          town={town}
          size={viewport}
          screen={screen}
          scale={view.scale}
        />
        {life && ((life.active && life.managing) || paths.length > 0) && (
          <Settlement town={town} life={life} paths={paths} camera={camera} />
        )}
        <DragPreview facing={dragFacing} camera={camera} ghost={grab.ghost} />
        {road?.message && (
          <span className={styles.problem} aria-hidden>
            {road.message}
          </span>
        )}
        {(grab.ghost?.reason || grab.warning) && (
          <span role="alert" className={styles.problem}>
            {grab.ghost?.reason || grab.warning}
          </span>
        )}
        {proposal && (
          <span
            className={styles.preview}
            role="img"
            aria-label={'自治预览 · ' + life?.plan?.label}
            style={{ ...screen(proposal.at), width: size, height: size }}
          >
            <BuildingArt kind={proposal.kind} marker />
          </span>
        )}
        {at && !grab.ghost && (
          <span
            className={styles.preview}
            aria-hidden
            data-invalid={invalid}
            style={{ ...screen(at), width: size, height: size }}
          >
            {plan ? <BuildingArt kind={plan} facing={facing} marker /> : <Plus size={20} />}
          </span>
        )}
      </div>
      <div className={styles.tools}>
        <CameraControls camera={camera} />
        {pier.locate}
      </div>
    </>
  );
}
