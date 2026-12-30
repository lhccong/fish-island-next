import { useRef, useState } from 'react';
import { useStore } from 'zustand';
import { Lightbulb, RotateCcw, Trophy, Waves } from 'lucide-react';
import { moveLimit, outcome, target } from '@/domain/match-three';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Board } from './Board';
import type { MatchSession } from './session';
import { useTurn } from './useTurn';
import styles from './MatchThree.module.css';

export function MatchThree({
  session,
  ranked = false,
}: {
  session: MatchSession;
  ranked?: boolean;
}) {
  const game = useStore(session.store, (s) => s.game);
  const error = useStore(session.store, (s) => s.error);
  const [confirm, setConfirm] = useState(false);
  const restart = useRef<HTMLButtonElement>(null);
  const { board, level, score, best, moves } = game;
  const turn = useTurn(session, board);
  const goal = target(level);
  const result = turn.frame ? 'playing' : outcome(game);
  const done = result !== 'playing';
  const status =
    result === 'won'
      ? '过关啦！还剩 ' + moves + ' 步'
      : result === 'lost'
        ? '步数用完了，还差 ' + (goal - score) + ' 分'
        : turn.message || '交换相邻伙伴，横竖连成三个即可消除';
  function next() {
    turn.clear();
    session.restart();
  }
  return (
    <section aria-label="海岛消消乐" className={styles.game}>
      <div className={styles.layout}>
        <header className={styles.header}>
          <h2>
            <Waves aria-hidden="true" size={24} />第 {level} 关
          </h2>
          <span>
            <Trophy aria-hidden="true" size={16} />
            最高分 {best || '—'}
          </span>
        </header>
        <div className={styles.stats}>
          <div>
            <span>得分 / 目标</span>
            <div>
              <strong>{score}</strong> / {goal}
            </div>
          </div>
          <div>
            <span>剩余步数</span>
            <strong>{moves}</strong>
          </div>
          <div
            className={styles.track}
            role="progressbar"
            aria-label="关卡进度"
            aria-valuenow={Math.min(score, goal)}
            aria-valuemax={goal}
          >
            <div style={{ width: Math.min(100, (score / goal) * 100) + '%' }} />
          </div>
        </div>
        <Board
          board={board}
          frame={turn.frame}
          tip={turn.tip}
          selected={turn.selected}
          done={done}
          onSelect={turn.choose}
          onSwap={turn.swap}
        />
        <div role="status" className={styles.status} data-result={result}>
          {status}
        </div>
        {!ranked && (
          <div className={styles.actions}>
            {done ? (
              <Button onClick={next}>{result === 'won' ? '下一关' : '再试一次'}</Button>
            ) : (
              <>
                <Button
                  ref={restart}
                  variant="secondary"
                  disabled={!!turn.frame || moves === moveLimit}
                  onClick={() => setConfirm(true)}
                >
                  <RotateCcw size={16} aria-hidden="true" />
                  重开
                </Button>
                <Button disabled={!!turn.frame} onClick={turn.suggest}>
                  <Lightbulb size={16} aria-hidden="true" />
                  {turn.tip ? '交换这对' : '提示'}
                </Button>
              </>
            )}
          </div>
        )}
        <p className={styles.help}>
          滑动或点选两格。四连清行列，五连清同类。<span>方向键移动，回车选取。</span>
        </p>
        {error && (
          <div role="alert" className={styles.warning}>
            {error === 'load'
              ? '存档读取失败，可重试或直接开始新局。'
              : '进度未能保存到本机，刷新可能丢失。'}
            <Button
              variant="secondary"
              disabled={!!turn.frame}
              onClick={() => {
                turn.clear();
                session.retry();
              }}
            >
              重试
            </Button>
          </div>
        )}
      </div>
      {confirm && (
        <ConfirmDialog
          title="重新开始本关？"
          description="本关分数和步数将重置，最高分会保留。"
          confirmLabel="重新开始"
          errorMessage="重开失败，请重试。"
          returnFocusRef={restart}
          onConfirm={next}
          onClose={() => setConfirm(false)}
        />
      )}
    </section>
  );
}
