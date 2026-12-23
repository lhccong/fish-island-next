import { useMemo, useState, type ReactNode } from 'react';
import { LocateFixed, Minus, Plus, Star } from 'lucide-react';
import {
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
  fence: ReturnType<typeof useFenceEditor> | null;
  onPlace: (p: Point) => void;
  onChoose: (plot: number) => void;
  children: ReactNode;
}
export function TownMap({
  town,
  camera,
  grab,
  decoration,
  onDecor,
  landMode,
  fence,
  selected,
  plan,
  at,
  invalid,
  onPlace,
  onChoose,
  children,
}: Props) {
  const { root, size: viewport, events, view, screen, target, zoom, min, max, reveal } = camera;
  const paths = useMemo(() => streets(town.sites, town.scenery), [town.sites, town.scenery]);
  const [aim, setAim] = useState<Point | null>(null);
  const origin = screen({ x: 0, y: 0 });
  const size = 60 * view.scale;
  const radius = linkDistance * view.scale;
  const cursor = at ?? town.sites[selected];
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
            paths={paths}
            fences={fence?.fences ?? town.fences}
            sites={town.sites}
            pet={town.pet}
          />
        </div>
        <button
          className={styles.land}
          type="button"
          aria-label={fence ? '选择围栏位置' : landMode ? '选择景观位置' : '选择建造位置'}
          onBlur={() => setAim(null)}
          aria-keyshortcuts="ArrowUp ArrowDown ArrowLeft ArrowRight"
          onClick={(e) => {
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
            if (fence || landMode) {
              const base =
                aim ??
                fence?.anchor ??
                (decoration === null ? null : town.scenery[decoration]) ??
                snap(view);
              const next = {
                x: Math.max(0, Math.min(world.width, base.x + dir.x * fenceStep)),
                y: Math.max(0, Math.min(world.height, base.y + dir.y * fenceStep)),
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
        {fence?.anchor && <span className={styles.pin} style={screen(fence.anchor)} aria-hidden />}
        {(fence || landMode) && aim && (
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
          disabled={!!fence || !!plan}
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
              disabled={!!fence}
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
        <StreetScene paths={paths} town={town} size={viewport} screen={screen} scale={view.scale} />
        <DragPreview camera={camera} ghost={grab.ghost} />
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
        {children}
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
      </div>
    </>
  );
}
