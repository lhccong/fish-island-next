import { useEffect, useRef } from 'react';
import { Check, RefreshCw } from 'lucide-react';
import { type Stone } from '@/domain/jade';
import { Button } from '@/shared/ui/Button';
import { nextSeed, type JadeSession } from './session';
import { paintRock } from './render';
import styles from './Jade.module.css';

function Thumbnail({ stone }: { stone: Stone }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (ctx) paintRock(ctx, stone);
  }, [stone]);
  return <canvas aria-hidden ref={canvas} width={144} height={96} />;
}

export function Market({
  stones,
  selected,
  onSelect,
  move,
  locked,
}: {
  stones: Stone[];
  selected: number;
  onSelect: (index: number) => void;
  move: JadeSession['move'];
  locked: boolean;
}) {
  return (
    <section className={styles.market} data-locked={locked} aria-label="原石市场">
      <div className={styles.row}>
        <h3>原石市场</h3>
        <Button
          variant="secondary"
          disabled={locked}
          onClick={() => move({ type: 'refresh', seed: nextSeed() })}
        >
          <RefreshCw size={14} aria-hidden />
          换一批
        </Button>
      </div>
      <div className={styles.lots}>
        {stones.map((stone) => (
          <button
            type="button"
            className={styles.lot}
            key={stone.index}
            aria-pressed={stone.index === selected}
            disabled={locked}
            onClick={() => {
              onSelect(stone.index);
            }}
          >
            <Thumbnail stone={stone} />
            <span>
              <strong>{stone.skin}</strong>
              <small>
                {stone.origin} · {stone.weight} kg
              </small>
            </span>
            <b>{stone.price.toLocaleString()}</b>
            {stone.index === selected && <Check size={14} aria-label="已选" />}
          </button>
        ))}
      </div>
    </section>
  );
}
