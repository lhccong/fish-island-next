import { useMemo, useState, type ReactNode } from 'react';
import { LocateFixed, Minus, Plus, Star } from 'lucide-react';
import {
  roadSnap,
  floodedRoad,
  roadStep,
  fenceStep,
  snap,
  linkDistance,
  people,
  siteName,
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
  at: Point | null;
  invalid: boolean;
  road: RoadEditorState | null;
  fence: ReturnType<typeof useFenceEditor> | null;
  onPlace: (p: Point) => void;
  onChoose: (plot: number) => void;
}
export function TownMap({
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
  at,
  invalid,
  onPlace,
  onChoose,
}: Props) {
  const { root, size: viewport, events, view, screen, target, zoom, min, max, reveal } = camera;
  const roads = road?.roads ?? town.roads;
  const flood = floodedRoad(town.story, day);
  const closed = flood && roads.find((p) => p.x === flood.x && p.y === flood.y);
  const paths = useMemo(() => streets(town.sites, roads, closed), [town.sites, roads, closed]);
  const pin = road?.anchor ?? fence?.anchor;
  const [aim, setAim] = useState<Point | null>(null);
  const origin = screen({ x: 0, y: 0 });
  const size = 60 * view.scale;
  const radius = linkDistance * view.scale;
  const cursor = at ?? town.sites[selected];
  const preview = grab.ghost
    ? grab.ghost.piece.type === 'building' && !grab.ghost.reason && grab.ghost.at
    : plan && !invalid && at;
  return (
    <>
      <div
        className={styles.map}
        ref={root}
        role="group"
        aria-label="小镇地图"
        data-zoom={view.scale.toFixed(3)}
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
            projects={town.story.projects}
            roads={roads}
            paths={paths}
            fences={fence?.fences ?? town.fences}
            sites={town.sites}
            preview={preview || null}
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
                (road ? roadSnap(view) : snap(view));
              const next = {
                x: Math.max(0, Math.min(world.width, base.x + dir.x * stride)),
                y: Math.max(0, Math.min(world.height, base.y + dir.y * stride)),
              };
              reveal(next);
              setAim(next);
              return;
            }
            const current = at ?? view;
            const stride = e.shiftKey ? 52 : 10;
            const point = {
              x: Math.round(Math.min(world.width, Math.max(0, current.x + dir.x * stride))),
              y: Math.round(Math.min(world.height, Math.max(0, current.y + dir.y * stride))),
            };
            reveal(point);
            onPlace(point);
          }}
        />
        {pin && <span className={styles.pin} style={screen(pin)} aria-hidden />}
        {(fence || landMode || road) && aim && (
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
          disabled={!!fence || !!plan || !!road}
          active={decoration}
          select={onDecor}
        />
        {town.sites.map((site, i) => {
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
              style={{ ...screen(site), width: size, height: size }}
              disabled={!!fence || !!road}
              {...(!plan ? grab.bind({ type: 'building', kind: site.kind, id: i }) : {})}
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
              <img alt="" src={'/assets/town/' + site.kind + '.png'} />
              {site.branch && <Star size={14} fill="currentColor" aria-hidden />}
            </button>
          );
        })}
        {pier.marker}
        <StreetScene
          day={day}
          paths={paths}
          town={town}
          size={viewport}
          screen={screen}
          scale={view.scale}
        />
        <DragPreview camera={camera} ghost={grab.ghost} />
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
        {at && !grab.ghost && (
          <span
            className={styles.preview}
            aria-hidden
            data-invalid={invalid}
            style={{ ...screen(at), width: size, height: size }}
          >
            {plan ? <img alt="" src={'/assets/town/' + plan + '.png'} /> : <Plus size={20} />}
          </span>
        )}
      </div>
      <div className={styles.tools}>
        <div className={styles.camera}>
          <button
            type="button"
            aria-label="缩小地图"
            disabled={view.scale <= min}
            onClick={() => zoom(1 / 1.25)}
          >
            <Minus size={18} />
          </button>
          <button type="button" aria-label="回到镇中心" title="回到镇中心" onClick={() => zoom(0)}>
            <LocateFixed size={18} />
          </button>
          <button
            type="button"
            aria-label="放大地图"
            disabled={view.scale >= max}
            onClick={() => zoom(1.25)}
          >
            <Plus size={18} />
          </button>
        </div>
        {pier.locate}
      </div>
    </>
  );
}
