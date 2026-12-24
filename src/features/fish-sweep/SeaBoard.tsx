import { useState, type KeyboardEvent } from 'react';
import { Check, CircleAlert, X } from 'lucide-react';
import { columns, neighbors, outcome, type Round, type Water } from '@/domain/fish-sweep';
import styles from './FishSweep.module.css';

interface SeaBoardProps {
  round: Round;
  water: Water;
  marking: boolean;
  canMark: boolean;
  onMove: (index: number, action: 'mark' | 'scan') => void;
}

export function SeaBoard({ round, water, marking, canMark, onMove }: SeaBoardProps) {
  const [focus, setFocus] = useState(0);
  const finished = round.ended !== null;
  const won = outcome(round) === 'won';
  const size = water.rows * columns;

  function onKey(event: KeyboardEvent<HTMLButtonElement>, cell: number) {
    const col = cell % columns;
    const moves: Record<string, number> = {
      ArrowRight: cell + Number(col < columns - 1),
      ArrowLeft: cell - Number(col > 0),
      ArrowDown: cell + columns,
      ArrowUp: cell - columns,
      Home: cell - col,
      End: cell - col + columns - 1,
    };
    const next = moves[event.key];
    if (next !== undefined) {
      event.preventDefault();
      const target = event.currentTarget.parentElement?.children.item(next);
      if (target instanceof HTMLButtonElement) target.focus();
    } else if (
      canMark &&
      event.key.toLowerCase() === 'f' &&
      !event.ctrlKey &&
      !event.altKey &&
      !event.metaKey
    ) {
      event.preventDefault();
      if (!event.repeat) onMove(cell, 'mark');
    }
  }

  return (
    <div className={styles.board} role="group" aria-label="扫鱼棋盘" data-finished={finished}>
      {Array.from({ length: size }, (_, i) => {
        const opened = round.opened.includes(i);
        const buoy = round.buoys.includes(i);
        const fish = finished && round.fish.includes(i);
        const count =
          opened && !fish
            ? neighbors(i, water.rows).filter((n) => round.fish.includes(n)).length
            : 0;
        const kind = fish
          ? opened
            ? 'hit'
            : 'fish'
          : buoy
            ? finished
              ? 'wrong'
              : 'buoy'
            : opened
              ? 'clear'
              : 'water';
        const label = {
          water: '未探查',
          clear: count ? '周围有' + count + '条鱼' : '空水域',
          buoy: '已放浮标',
          wrong: '标错了',
          fish: buoy ? '已标记的鱼' : '小鱼',
          hit: '惊动的小鱼',
        }[kind];
        return (
          <button
            type="button"
            key={i}
            tabIndex={focus === i ? 0 : -1}
            aria-label={`第${Math.floor(i / columns) + 1}行第${(i % columns) + 1}列，${label}`}
            aria-disabled={finished}
            aria-keyshortcuts={canMark ? 'F' : undefined}
            data-kind={kind}
            data-count={count}
            className={styles.cell}
            onFocus={() => setFocus(i)}
            onKeyDown={(event) => onKey(event, i)}
            onContextMenu={(event) => {
              event.preventDefault();
              if (canMark) onMove(i, 'mark');
            }}
            onClick={() => onMove(i, marking ? 'mark' : 'scan')}
          >
            {fish ? (
              <svg aria-hidden="true" viewBox="-60 -49 142 96">
                <use href="/assets/fish-sweep.svg#fish" />
              </svg>
            ) : buoy ? (
              <svg aria-hidden="true" viewBox="-50 -75 100 102">
                <use href="/assets/fish-sweep.svg#buoy" />
              </svg>
            ) : (
              count || null
            )}
            {kind === 'wrong' && <X aria-hidden="true" className={styles.badge} />}
            {kind === 'hit' && <CircleAlert aria-hidden="true" className={styles.badge} />}
            {fish && buoy && !won && <Check aria-hidden="true" className={styles.badge} />}
          </button>
        );
      })}
    </div>
  );
}
