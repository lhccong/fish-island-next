import { landscapes, type Nature } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { Sprite } from './Scenery';
import type { Grab } from './useGrab';
import styles from './Town.module.css';

export function LandscapeTools({
  grab,
  kind,
  selected,
  choose,
  remove,
  busy,
}: {
  grab: Grab;
  kind: Nature | null;
  selected: boolean;
  choose: (kind: Nature | null) => void;
  remove: () => void;
  busy: boolean;
}) {
  return (
    <div className={styles.palette}>
      <div className={styles.nature}>
        {(Object.keys(landscapes) as Nature[]).map((k) => (
          <button
            type="button"
            className={styles.blueprint}
            key={k}
            aria-pressed={kind === k && !selected}
            {...grab.bind({ type: 'nature', kind: k, id: null })}
            onClick={() => choose(kind === k && !selected ? null : k)}
          >
            <span aria-hidden>
              <Sprite kind={k} />
            </span>
            {landscapes[k].name}
          </button>
        ))}
      </div>
      {kind && (
        <div className={styles.selection}>
          <p>
            {landscapes[kind].name} · {selected ? '拖动或点空地移动' : '点草地可连续放置'}
          </p>
          <div className={styles.row}>
            {selected && (
              <Button disabled={busy} variant="secondary" onClick={remove}>
                移除景观
              </Button>
            )}
            <Button variant="secondary" onClick={() => choose(null)}>
              完成
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
