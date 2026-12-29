import { useMemo, useRef, useState } from 'react';
import { Gem, Wallet } from 'lucide-react';
import { useStore } from 'zustand';
import { bankrupt, lotCount, makeStone, type Deal } from '@/domain/jade';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import { Market } from './Market';
import { Trade } from './Trade';
import type { JadeSession } from './session';
import styles from './Jade.module.css';

function Ledger({ deals }: { deals: Deal[] }) {
  return (
    <section className={styles.ledger} aria-label="最近成交">
      <h3>最近成交</h3>
      {!deals.length && <p>还没有成交，卖出第一块原石后可查看盈亏。</p>}
      {deals.map((d) => {
        const profit = d.income - d.price;
        return (
          <div key={d.seed} className={styles.deal}>
            <strong>{makeStone(d.seed, d.index).skin}</strong>
            <small>
              {d.early ? '提前卖出' : '磨完卖出'} · {d.price.toLocaleString()} →{' '}
              {d.income.toLocaleString()}
            </small>
            <b data-loss={profit < 0}>
              {profit > 0 ? '+' : ''}
              {profit.toLocaleString()} 金
            </b>
            {d.early && <small>磨完可卖 {d.full.toLocaleString()} 金</small>}
          </div>
        );
      })}
    </section>
  );
}

export function Jade({ session }: { session: JadeSession }) {
  const { game, error } = useStore(session.store);
  const stones = useMemo(
    () => Array.from({ length: lotCount }, (_, i) => makeStone(game.seed, i)),
    [game.seed],
  );
  const [confirm, setConfirm] = useState(false);
  const top = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section className={styles.game} aria-label="一刀暴富">
      <div ref={top} className={styles.header}>
        <h2>
          <Gem aria-hidden size={22} />
          赌石模拟器
        </h2>
        {error !== 'read' && (
          <span>
            <Wallet size={16} aria-hidden />
            {game.cash.toLocaleString()} 金
          </span>
        )}
      </div>
      {error && (
        <div className={styles.warning} role="alert">
          <span>
            {error === 'read'
              ? '存档读取失败，可重试或新开一局。'
              : '进度未能保存，刷新后可能丢失。'}
          </span>
          <Button variant="secondary" onClick={session.retry}>
            重试
          </Button>
          {error === 'read' && (
            <Button ref={trigger} onClick={() => setConfirm(true)}>
              新开一局
            </Button>
          )}
        </div>
      )}
      {confirm && (
        <ConfirmDialog
          title="新开一局？"
          description="将覆盖本机原有存档，重新领取 10 万金。"
          returnFocusRef={trigger}
          confirmLabel="重新开始"
          errorMessage="未能新建，请重试。"
          onConfirm={session.replace}
          onClose={() => setConfirm(false)}
        />
      )}
      {error !== 'read' && (
        <div className={styles.layout}>
          <Trade
            key={game.seed + '-' + game.index}
            game={game}
            stone={stones[game.index]!}
            flush={session.flush}
            move={session.move}
          />
          <Market
            stones={stones}
            selected={game.index}
            onSelect={(index) => {
              if (index !== game.index) session.move({ type: 'select', index });
              top.current?.scrollIntoView({ block: 'nearest' });
            }}
            move={session.move}
            locked={game.stage !== 'market' || bankrupt(game)}
          />
          <Ledger deals={game.deals} />
        </div>
      )}
    </section>
  );
}
