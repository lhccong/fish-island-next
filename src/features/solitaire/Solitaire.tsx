import { useSyncExternalStore } from 'react';
import { Layers, Lightbulb, Undo2, Trophy, Fish } from 'lucide-react';
import { canDeal } from '@/domain/solitaire';
import { Button } from '@/shared/ui/Button';
import { levels, type SolitaireSession } from './session';
import { GameDialog } from './GameDialog';
import { Tableau } from './Tableau';
import styles from './Solitaire.module.css';

export function Solitaire({ session }: { session: SolitaireSession }) {
  const state = useSyncExternalStore(session.subscribe, session.getSnapshot);
  const {
    save: { board, history },
    error,
    message,
    picked,
  } = state;
  const won = board.completed.length === 8;
  const draw = canDeal(board);
  const prompt = picked
    ? '点虚线框落牌，再点原牌取消选择'
    : !draw && board.stock.length
      ? '填满空列后才能发牌'
      : '接在点数大 1 的牌下。同花色从 K 排到 A 自动收组。';
  return (
    <section className={styles.game} aria-label="摸鱼纸牌">
      {error && (
        <div className={styles.error} role="alert">
          {error === 'load' ? '无法读取存档，请重试或开新局。' : '本机保存失败，刷新可能丢失进度。'}
          <Button variant="secondary" onClick={session.retry}>
            重试
          </Button>
          {error === 'load' && <GameDialog onStart={session.restart} />}
        </div>
      )}
      {error !== 'load' && (
        <>
          <div className={styles.toolbar}>
            <div className={styles.stats}>
              <strong>{levels[board.difficulty]}</strong>
              <span>{board.moves} 步</span>
              <span className={styles.progress}>
                <Fish aria-hidden="true" size={18} />
                {board.completed.length} / 8 组
              </span>
            </div>
            <div className={styles.actions}>
              <GameDialog onStart={session.restart} />
              <Button variant="secondary" disabled={!history.length} onClick={session.undo}>
                <Undo2 size={16} aria-hidden="true" />
                撤销
              </Button>
              <Button variant="secondary" disabled={won} onClick={session.hint}>
                <Lightbulb size={16} aria-hidden="true" />
                提示
              </Button>
              <Button
                aria-label={`发牌，剩余 ${board.stock.length / 10} 轮`}
                disabled={!draw}
                onClick={session.deal}
              >
                <Layers size={16} aria-hidden="true" />
                发牌 {board.stock.length / 10}
              </Button>
            </div>
          </div>
          {won ? (
            <div className={styles.win} role="status">
              <Trophy size={44} aria-hidden="true" />
              <h2>八群小鱼都回家啦！</h2>
              <span>
                {levels[board.difficulty]} · 共用 {board.moves} 步
              </span>
              <Button onClick={() => session.restart(board.difficulty)}>再来一局</Button>
            </div>
          ) : (
            <>
              <div className={styles.prompt} role="status">
                {message || prompt}
              </div>
              <Tableau session={session} state={state} />
            </>
          )}
        </>
      )}
    </section>
  );
}
