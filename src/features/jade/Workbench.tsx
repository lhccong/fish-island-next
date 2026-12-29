import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent } from 'react';
import { Eraser, Flashlight } from 'lucide-react';
import { height, width, minBrush, maxBrush, offers, type Point, type Stone } from '@/domain/jade';
import { Slider } from '@/shared/ui/Slider';
import { Button } from '@/shared/ui/Button';
import { lampReading, prepareBoard } from './render';
import type { JadeSession } from './session';
import styles from './Jade.module.css';

type Props = {
  stone: Stone;
  mask: Uint8Array;
  owned: boolean;
  done: boolean;
  remaining: number;
  radius: number;
  value: number;
  loss: number;
  paused: boolean;
  move: JadeSession['move'];
  flush: JadeSession['flush'];
};
const center = { x: width / 2, y: height / 2 };

export function Workbench({
  stone,
  mask,
  owned,
  done,
  remaining,
  radius,
  value,
  loss,
  paused,
  move,
  flush,
}: Props) {
  const [grinding, setGrinding] = useState(owned);
  const [point, setPoint] = useState(center);
  const drag = useRef<{ id: number; point: Point } | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const paint = useRef<ReturnType<typeof prepareBoard> | null>(null);
  useLayoutEffect(() => {
    paint.current = prepareBoard(canvas.current!, stone);
    return () => {
      paint.current = null;
    };
  }, [stone]);
  useLayoutEffect(() => {
    paint.current?.(mask, done);
  }, [mask, done, stone]);
  useEffect(() => {
    window.addEventListener('pagehide', flush);
    return () => {
      window.removeEventListener('pagehide', flush);
      flush();
    };
  }, [flush]);

  const active = !paused && !done;
  const probe = !grinding && active ? lampReading(stone, point) : null;
  function track(event: PointerEvent<HTMLCanvasElement>, start = false) {
    if (!active || !event.isPrimary) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const next = {
      x: ((event.clientX - rect.left) * width) / rect.width,
      y: ((event.clientY - rect.top) * height) / rect.height,
    };
    setPoint(next);
    if (!start && event.pointerId !== drag.current?.id) return;
    if (grinding)
      move({ type: 'grind', from: start ? next : (drag.current?.point ?? next), to: next });
    drag.current = { id: event.pointerId, point: next };
  }
  function finish(event: PointerEvent<HTMLCanvasElement>) {
    if (event.pointerId !== drag.current?.id) return;
    drag.current = null;
    flush();
  }
  const hint = paused
    ? '商人已出价'
    : done
      ? '玉料已磨开'
      : grinding
        ? '按住拖动磨石'
        : (probe?.text ?? '移到石面上打灯');
  const position = { left: (point.x / width) * 100 + '%', top: (point.y / height) * 100 + '%' };
  return (
    <>
      <div className={styles.studio}>
        <div className={styles.label}>
          <strong>
            {stone.origin} · {stone.skin}
          </strong>
          {owned ? (
            <span className={styles.live}>
              估值 <strong>{value.toLocaleString()} 金</strong>
            </span>
          ) : (
            <span>{stone.weight} kg</span>
          )}
        </div>
        <div className={styles.frame}>
          <canvas
            ref={canvas}
            className={styles.rock}
            width={width * 3}
            height={height * 3}
            role={active ? 'application' : 'img'}
            tabIndex={active ? 0 : undefined}
            aria-label={
              paused
                ? '商人报价中'
                : done
                  ? '完整玉料'
                  : grinding
                    ? '磨石，方向键移动，空格磨石，按住 Shift 加方向键连续磨石'
                    : '打灯，方向键移动光圈'
            }
            data-tool={!active ? 'fixed' : grinding ? 'grind' : 'light'}
            onPointerDown={(e) => {
              if (!active || !e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
              track(e, true);
            }}
            onPointerMove={(e) => track(e)}
            onPointerUp={(e) => {
              if (e.pointerId === drag.current?.id) track(e);
              finish(e);
            }}
            onPointerCancel={finish}
            onLostPointerCapture={finish}
            onKeyDown={(e) => {
              if (!active) return;
              const dx = Number(e.key === 'ArrowRight') - Number(e.key === 'ArrowLeft');
              const dy = Number(e.key === 'ArrowDown') - Number(e.key === 'ArrowUp');
              const rub =
                grinding && (e.key === ' ' || e.key === 'Enter' || (e.shiftKey && (dx || dy)));
              if (!rub && !dx && !dy) return;
              e.preventDefault();
              const next = {
                x: Math.max(0, Math.min(width, point.x + dx * 8)),
                y: Math.max(0, Math.min(height, point.y + dy * 8)),
              };
              if (rub) {
                move({ type: 'grind', from: point, to: next });
                flush();
              }
              setPoint(next);
            }}
          />
          {probe && (
            <div
              className={styles.glow}
              aria-hidden
              style={{
                ...position,
                width: 18 + probe.strength * 23 + '%',
                color: 'rgb(' + probe.rgb.join(' ') + ')',
              }}
            />
          )}
          {grinding && active && (
            <div
              aria-hidden
              className={styles.brush}
              style={{ ...position, width: (radius * 200) / width + '%' }}
            />
          )}
        </div>
        <div className={styles.readout}>
          <span>{loss > 0 ? '裂纹扣减 −' + loss.toLocaleString() + ' 金' : hint}</span>
          {owned && <span>石皮剩余 {remaining}%</span>}
        </div>
        {owned && (
          <div
            role="progressbar"
            aria-label="剩余石皮"
            aria-valuenow={remaining}
            className={styles.progress}
          >
            <div style={{ width: remaining + '%' }} />
            {offers.map((at) => (
              <i key={at} aria-hidden style={{ left: at + '%' }} />
            ))}
          </div>
        )}
      </div>
      {active && (
        <div className={styles.tools} role="group" aria-label="鉴石工具">
          <Button
            variant="secondary"
            aria-pressed={!grinding}
            onClick={() => {
              setGrinding(false);
              setPoint(center);
            }}
          >
            <Flashlight size={16} aria-hidden />
            打灯
          </Button>
          <Button
            variant="secondary"
            disabled={!owned}
            aria-pressed={grinding}
            onClick={() => {
              setGrinding(true);
              setPoint(center);
            }}
          >
            <Eraser size={16} aria-hidden />
            磨石
          </Button>
          {owned && (
            <div className={styles.size}>
              <Slider
                label="磨头大小"
                value={radius}
                valueText={String(radius)}
                min={minBrush}
                max={maxBrush}
                disabled={!grinding}
                onValueChange={(n) => move({ type: 'resize', radius: n })}
              />
            </div>
          )}
        </div>
      )}
    </>
  );
}
