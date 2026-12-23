import { useRef } from 'react';
import { Anchor } from 'lucide-react';
import { canMove, canPick, rank, suit, type Picked } from '@/domain/solitaire';
import type { SolitaireSession } from './session';
import styles from './Tableau.module.css';

const kinds = ['蓝鲸', '小丑鱼', '章鱼', '海龟'];
const marks = ['♠', '♥', '♣', '♦'];
const ranks = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const slots = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function Tableau({
  session,
  state,
}: {
  session: SolitaireSession;
  state: ReturnType<SolitaireSession['getSnapshot']>;
}) {
  const drag = useRef<Picked | null>(null);
  const pressed = useRef<Picked | null>(null);
  const {
    save: { board },
    picked,
    target,
  } = state;
  return (
    <div
      className={styles.sea}
      onKeyDown={(event) => {
        if (event.key === 'Escape' && picked) {
          event.preventDefault();
          event.stopPropagation();
          session.cancel();
        }
      }}
    >
      <div className={styles.grid}>
        {board.columns.map(({ cards, hidden }, column) => {
          const legal = picked && canMove(board, picked, column);
          const highlight = target === null ? legal : column === target;
          const name = '第 ' + (column + 1) + ' 列';
          return (
            <div
              className={styles.pile}
              key={slots[column]}
              role="group"
              aria-label={name}
              data-destination={highlight || undefined}
              onDragOver={(event) => {
                if (drag.current) event.preventDefault();
              }}
              onDrop={(event) => {
                if (!drag.current) return;
                event.preventDefault();
                session.drop(drag.current, column);
                drag.current = null;
              }}
            >
              {!cards.length && (
                <button
                  type="button"
                  className={styles.empty}
                  aria-label={name + ' 空列'}
                  onClick={() => session.click(column, -1)}
                >
                  <Anchor size={22} aria-hidden="true" />
                </button>
              )}
              {cards.map((id, index) => {
                if (index < hidden)
                  return <div key={id} aria-hidden="true" className={styles.back} />;
                const kind = suit(id, board.difficulty);
                const value = ranks[rank(id) - 1];
                const selected = picked?.column === column && index >= picked.index;
                const from = { column, index };
                return (
                  <button
                    type="button"
                    className={styles.face}
                    key={id}
                    data-kind={kind}
                    aria-pressed={selected}
                    aria-label={`${name} ${kinds[kind]} ${value}${highlight && index === cards.length - 1 ? '，可落牌' : ''}`}
                    onClick={() => session.click(column, index)}
                    draggable={canPick(board, from)}
                    onMouseDown={() => {
                      pressed.current = from;
                    }}
                    onDragStart={(event) => {
                      // Scrolling before dragstart can leave a different card under the pointer.
                      const origin = pressed.current ?? from;
                      if (!canPick(board, origin)) {
                        event.preventDefault();
                        return;
                      }
                      event.dataTransfer.effectAllowed = 'move';
                      event.dataTransfer.setData('application/x-solitaire', 'move');
                      drag.current = origin;
                      session.select(origin);
                    }}
                    onDragEnd={() => {
                      pressed.current = null;
                      if (drag.current) session.cancel();
                      drag.current = null;
                    }}
                  >
                    <span className={styles.rank}>
                      {value}
                      <span>{marks[kind]}</span>
                    </span>
                    {index === cards.length - 1 && (
                      <svg aria-hidden="true" className={styles.fish} viewBox="0 0 100 80">
                        <use href={`/assets/solitaire-fish.svg#kind-${kind}`} />
                      </svg>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
