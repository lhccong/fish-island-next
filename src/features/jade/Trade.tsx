import { useMemo } from 'react';
import { appraise, bankrupt, createFace, finishAt, type Game, type Stone } from '@/domain/jade';
import { Button } from '@/shared/ui/Button';
import { nextSeed, type JadeSession } from './session';
import { Workbench } from './Workbench';
import styles from './Jade.module.css';

function difference(n: number) {
  return (n > 0 ? '+' : '') + n.toLocaleString();
}

export function Trade({
  game,
  stone,
  move,
  flush,
}: {
  game: Game;
  stone: Stone;
  move: JadeSession['move'];
  flush: JadeSession['flush'];
}) {
  const face = useMemo(() => createFace(stone), [stone]);
  const { done, remaining, offer, next, value, tone, loss } = appraise(
    face,
    game.mask,
    game.passed,
  );
  const market = game.stage === 'market';
  const paused = offer !== null;
  const last = game.deals[0];
  const profit = (offer ?? value) - stone.price;
  return (
    <div className={styles.trade}>
      <Workbench
        key={game.stage}
        stone={stone}
        mask={game.mask}
        owned={!market}
        remaining={remaining}
        radius={game.radius}
        paused={paused}
        done={done}
        value={value}
        loss={loss}
        move={move}
        flush={flush}
      />
      <div className={styles.invoice}>
        <div className={styles.row}>
          <div>
            <small>
              {market ? '摊主开价' : done ? '玉料估值' : paused ? '商人报价' : '买入价'}
            </small>
            <strong className={styles.price}>
              {(offer ?? (done ? value : stone.price)).toLocaleString()} 金
            </strong>
          </div>
          {bankrupt(game) ? (
            <Button onClick={() => move({ type: 'restart', seed: nextSeed() })}>重新创业</Button>
          ) : market ? (
            <Button disabled={game.cash < stone.price} onClick={() => move({ type: 'buy' })}>
              {game.cash < stone.price ? '余额不足' : '买入原石'}
            </Button>
          ) : paused || done ? (
            <div className={styles.actions}>
              {paused && (
                <Button variant="secondary" onClick={() => move({ type: 'continue' })}>
                  继续磨
                </Button>
              )}
              <Button onClick={() => move({ type: 'sell', seed: nextSeed() })}>
                {done ? '出售玉料' : '接受报价'}
              </Button>
            </div>
          ) : (
            <p>
              {next !== undefined
                ? '石皮剩 ' + next + '% 时报价'
                : '石皮剩 ' + (100 - finishAt) + '% 时自动磨完'}
            </p>
          )}
        </div>
        {!market ? (
          <div className={styles.row}>
            <span>
              {tone === '未鉴定'
                ? '磨开石皮查看成色'
                : stone.grade + ' · ' + tone + ' · ' + (loss ? '有裂' : '未见裂纹')}
            </span>
            <b data-loss={profit < 0}>
              {paused ? '卖出盈亏' : done ? '盈亏' : '预计盈亏'} {difference(profit)}
            </b>
          </div>
        ) : (
          <p role="status">
            {bankrupt(game)
              ? '资金不够买下一块了。重新创业可领 10 万金，清空本轮记录。'
              : last
                ? '上笔成交 ' +
                  last.income.toLocaleString() +
                  ' 金，盈亏 ' +
                  difference(last.income - last.price) +
                  ' 金。'
                : '打灯观察成色，买入后可用磨石工具擦去石皮。'}
          </p>
        )}
        {paused && (
          <p role="status">商人出价 {offer.toLocaleString()} 金，继续磨将放弃本次报价。</p>
        )}
      </div>
    </div>
  );
}
