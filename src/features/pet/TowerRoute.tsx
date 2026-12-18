import { Check, LockKeyhole, Swords } from 'lucide-react';
import type { TowerProgress } from '@/domain/pet';
import { Button } from '@/shared/ui/Button';
import styles from './Tower.module.css';

export function TowerRoute({
  progress: { floor, nextFloor, maxOpenFloor },
  onPreview,
}: {
  progress: TowerProgress;
  onPreview: (floor: number) => void;
}) {
  const current = nextFloor ?? floor;
  const start = Math.max(1, Math.min(current - 2, maxOpenFloor ? maxOpenFloor - 4 : current));
  const floors = Array.from({ length: 5 }, (_, index) => start + index).filter(
    (value) => !maxOpenFloor || value <= maxOpenFloor,
  );
  return (
    <section className={styles.route}>
      <h4>楼层预览</h4>
      <ol className={styles.track} aria-label="附近楼层">
        {floors.map((value) => {
          const cleared = value <= floor;
          const active = value === nextFloor;
          const Icon = cleared ? Check : active ? Swords : LockKeyhole;
          return (
            <li key={value} data-cleared={cleared || undefined}>
              <button
                type="button"
                aria-label={`预览第 ${value} 层`}
                aria-description={cleared ? '已通关' : active ? '当前挑战' : '待挑战'}
                aria-current={active ? 'step' : undefined}
                onClick={() => onPreview(value)}
              >
                <span>
                  <Icon size={18} aria-hidden="true" />
                </span>
                {value} 层
              </button>
            </li>
          );
        })}
      </ol>
      <form
        className={styles.form}
        onSubmit={(event) => {
          event.preventDefault();
          const value = Number(new FormData(event.currentTarget).get('floor'));
          if (Number.isSafeInteger(value) && value >= 1 && (!maxOpenFloor || value <= maxOpenFloor))
            onPreview(value);
        }}
      >
        <label>
          指定楼层
          <input
            name="floor"
            aria-label="预览楼层"
            type="number"
            inputMode="numeric"
            min={1}
            max={maxOpenFloor || undefined}
            step={1}
            defaultValue={current || 1}
            required
          />
        </label>
        <Button variant="secondary" type="submit">
          查看守卫
        </Button>
      </form>
    </section>
  );
}
