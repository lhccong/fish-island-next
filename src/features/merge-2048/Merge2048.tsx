import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import { useId, useRef, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { roundStatus, type Direction } from '@/domain/merge-2048';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import type { Merge2048Session } from './model/session';
import { Board } from './ui/Board';
import styles from './ui/Merge2048.module.css';

const directionControls = [
  { direction: 'left', key: 'ArrowLeft', label: '向左移动', Icon: ArrowLeft },
  { direction: 'up', key: 'ArrowUp', label: '向上移动', Icon: ArrowUp },
  { direction: 'down', key: 'ArrowDown', label: '向下移动', Icon: ArrowDown },
  { direction: 'right', key: 'ArrowRight', label: '向右移动', Icon: ArrowRight },
] as const;
const scoreFormat = new Intl.NumberFormat('zh-CN');

export function Merge2048({
  session,
  ranked = false,
}: {
  session: Merge2048Session;
  ranked?: boolean;
}) {
  const { round, bestScore, notice, motion } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  const [confirming, setConfirming] = useState(false);
  const restartRef = useRef<HTMLButtonElement>(null);
  const boardRef = useRef<HTMLDivElement>(null);
  const hintId = useId();
  const status = roundStatus(round);

  const move = (direction: Direction) => {
    if (!confirming) session.move(direction);
  };
  const handleKey = (event: KeyboardEvent) => {
    if (
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      event.shiftKey ||
      event.nativeEvent.isComposing
    )
      return;
    if (!(event.target instanceof Node) || !event.currentTarget.contains(event.target)) return;
    const control = directionControls.find(({ key }) => key === event.key);
    if (!control || status !== 'playing' || confirming) return;
    event.preventDefault();
    move(control.direction);
  };

  return (
    <section className={styles.game} aria-label="2048 游戏">
      <div className={styles.layout}>
        <dl className={styles.scores}>
          <div>
            <dt>当前分数</dt>
            <dd>{scoreFormat.format(round.score)}</dd>
          </div>
          <div>
            <dt>最高分</dt>
            <dd>{scoreFormat.format(bestScore)}</dd>
          </div>
        </dl>
        <div className={styles.playfield} onKeyDown={handleKey}>
          <Board
            board={round.board}
            moveNumber={round.moves}
            motion={motion}
            boardRef={boardRef}
            hintId={hintId}
            onMove={move}
          />
        </div>
        <div className={styles.controls}>
          <p id={hintId} className={styles.hint}>
            <span className={styles.keys}>聚焦棋盘后，用方向键合并相同数字。</span>
            <span className={styles.touch}>在棋盘上滑动，合并相同数字。</span>
          </p>
          <div className={styles.status} role="status">
            {status === 'goal' && '已合成 2048！可以继续挑战。'}
            {status === 'over' && '没有可移动的方块，本局结束。'}
          </div>
          <div
            className={styles.directions}
            role="group"
            aria-label="移动方向"
            onKeyDown={handleKey}
          >
            {directionControls.map(({ direction, label, key, Icon }) => (
              <Button
                key={direction}
                variant="secondary"
                className={styles.direction}
                aria-label={label}
                aria-keyshortcuts={key}
                disabled={status !== 'playing'}
                onClick={() => {
                  boardRef.current?.focus({ preventScroll: true });
                  move(direction);
                }}
              >
                <Icon size={18} aria-hidden="true" />
              </Button>
            ))}
          </div>
          <div className={styles.actions}>
            {!ranked && (
              <Button
                ref={restartRef}
                variant={status === 'over' ? 'primary' : 'secondary'}
                onClick={() => {
                  if (status === 'over' || round.moves === 0) session.restart();
                  else setConfirming(true);
                }}
              >
                {status === 'over' ? '再玩一次' : '重新开始'}
              </Button>
            )}
            {status === 'goal' && (
              <Button
                onClick={() => {
                  boardRef.current?.focus({ preventScroll: true });
                  session.continuePlaying();
                }}
              >
                继续挑战
              </Button>
            )}
          </div>
          {notice && (
            <p className={styles.notice} role="status">
              {notice === 'invalid'
                ? '存档无法恢复，已开启新一局。'
                : '本机存档不可用，仍可继续当前对局。'}
            </p>
          )}
        </div>
      </div>
      {confirming && (
        <ConfirmDialog
          title="重新开始？"
          description="本局进度会清空，最高分会保留。"
          confirmLabel="重新开始"
          errorMessage="无法开始新一局，请重试。"
          returnFocusRef={restartRef}
          onConfirm={session.restart}
          onClose={() => setConfirming(false)}
        />
      )}
    </section>
  );
}
