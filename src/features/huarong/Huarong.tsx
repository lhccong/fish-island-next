import { useId, useRef, useState } from 'react';
import { useStore } from 'zustand';
import { Lightbulb, RotateCcw, Undo2, Trophy } from 'lucide-react';
import { escaped, legalMoves, levels, pieces, type Move } from '@/domain/huarong';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { PuzzleBoard } from './Board';
import { directionNames } from './directions';
import type { HuarongSession } from './session';
import { useHint } from './useHint';
import styles from './Huarong.module.css';

export function Huarong({
  session,
  ranked = false,
}: {
  session: HuarongSession;
  ranked?: boolean;
}) {
  const game = useStore(session.store, (state) => state.game);
  const error = useStore(session.store, (state) => state.error);
  const { level, rounds } = game;
  const { board, moves, best } = rounds[level];
  const done = escaped(board);
  const [confirming, setConfirming] = useState(false);
  const restart = useRef<HTMLButtonElement>(null);
  const group = useId();
  const [selected, setSelected] = useState<number | null>(null);
  const { hint, request, clear } = useHint(board);
  const tip = hint?.status === 'ready' ? hint.move : undefined;
  function select(piece: number | null = null) {
    clear();
    setSelected(piece);
  }
  function move(step: Move) {
    select();
    session.move(step);
  }
  const message = done
    ? '小鱼游回大海啦！共用 ' + moves.length + ' 步。'
    : tip
      ? (tip.piece >= 6 ? '选中的贝壳' : pieces[tip.piece]!.name) +
        '向' +
        directionNames[tip.direction] +
        '移动一格'
      : hint?.status === 'failed'
        ? '未找到出路，请撤销后再试。'
        : selected === null
          ? '把小鱼移到下方的出海口'
          : legalMoves(board).some((m) => m.piece === selected)
            ? '点箭头选择移动方向'
            : '这里游不动，换一块试试。';

  return (
    <section aria-label="摸鱼华容道" className={styles.game}>
      <div className={styles.layout}>
        <header className={styles.header}>
          <h2>摸鱼华容道</h2>
          <div className={styles.stats}>
            <strong>{moves.length} 步</strong>
            <span>
              <Trophy size={15} aria-hidden="true" />
              最佳 {best === null ? '—' : best + ' 步'}
            </span>
          </div>
        </header>
        {!ranked && (
          <div className={styles.levels} role="radiogroup" aria-label="关卡">
            {levels.map(({ id, name }) => (
              <label key={id}>
                <input
                  type="radio"
                  name={group}
                  checked={id === level}
                  onChange={() => {
                    select();
                    session.select(id);
                  }}
                />
                <span>{name}</span>
              </label>
            ))}
          </div>
        )}
        <div className={styles.feedback} role="status" data-highlight={done || !!tip}>
          {hint?.status === 'pending' ? (
            <LoadingIndicator compact>正在寻找水道…</LoadingIndicator>
          ) : (
            message
          )}
        </div>
        <PuzzleBoard
          key={level}
          board={board}
          selected={tip?.piece ?? selected}
          hint={tip}
          onSelect={select}
          onMove={move}
        />
        <div className={styles.tools}>
          <Button
            variant="secondary"
            disabled={!moves.length}
            onClick={() => {
              select();
              session.undo();
            }}
          >
            <Undo2 size={16} aria-hidden="true" />
            撤销
          </Button>
          {!ranked && (
            <>
              <Button
                variant="secondary"
                ref={restart}
                disabled={!moves.length}
                onClick={() => {
                  if (done) {
                    select();
                    session.restart();
                  } else setConfirming(true);
                }}
              >
                <RotateCcw size={16} aria-hidden="true" />
                {done ? '再来一局' : '重开'}
              </Button>
              <Button
                disabled={done}
                aria-disabled={done || hint?.status === 'pending'}
                onClick={() => {
                  if (hint?.status === 'pending') return;
                  setSelected(null);
                  if (tip) move(tip);
                  else request();
                }}
              >
                <Lightbulb size={16} aria-hidden="true" />
                {tip ? '走这步' : '提示'}
              </Button>
            </>
          )}
        </div>
        <p className={styles.help}>
          拖动或点选滑块，每次移动一格。<span>用 Tab 选中滑块，按方向键移动。</span>
        </p>
        {error && (
          <div role="alert" className={styles.warning}>
            {error === 'load'
              ? '存档读取失败，可重试或开始新局。'
              : '进度未能保存到本机，刷新可能丢失。'}
            <Button
              variant="secondary"
              onClick={() => {
                select();
                session.retry();
              }}
            >
              重试
            </Button>
          </div>
        )}
      </div>
      {confirming && (
        <ConfirmDialog
          title="重新开始？"
          description="本关进度将清空，最佳步数会保留。"
          confirmLabel="重新开始"
          errorMessage="重开失败，请重试。"
          returnFocusRef={restart}
          onConfirm={() => {
            select();
            session.restart();
          }}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
