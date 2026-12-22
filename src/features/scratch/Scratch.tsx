import { useEffect, useSyncExternalStore } from 'react';
import { Coins, History, Ticket as TicketIcon } from 'lucide-react';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import { changeLabel, kinds, offers, price, type ScratchState } from '@/domain/scratch';
import { Button } from '@/shared/ui/Button';
import { Ticket } from './Ticket';
import { ToolPicker } from './ToolPicker';
import { Sound } from './Sound';
import { Rules } from './Rules';
import { type ScratchSession } from './session';
import styles from './Scratch.module.css';

function Ledger({ game }: { game: ScratchState }) {
  return (
    <aside className={styles.ledger}>
      <h3>
        <History aria-hidden size={18} />
        我的奖票
      </h3>
      <dl>
        <div>
          <dt>已刮</dt>
          <dd>{game.count} 张</dd>
        </div>
        <div>
          <dt>累计中奖</dt>
          <dd>{game.total.toLocaleString()} 分</dd>
        </div>
      </dl>
      <h4>最近记录</h4>
      {game.history.length === 0 ? (
        <div className={styles.empty}>
          <TicketIcon size={32} aria-hidden />
          刮完第一张就会有记录
        </div>
      ) : (
        <ol>
          {game.history.map((row) => (
            <li key={row.id}>
              <div>
                {offers[row.kind].name}
                <small>
                  {row.day.slice(5)} · {row.cost ? row.cost + ' 分票' : '免费票'}
                </small>
              </div>
              <div>
                {row.reward ? <b>奖励 {row.reward} 分</b> : <span>未中奖</span>}
                <small>{changeLabel(row)}</small>
              </div>
            </li>
          ))}
        </ol>
      )}
    </aside>
  );
}

export function Scratch({ session }: { session: ScratchSession }) {
  const { game, kind, tool, busy, error, notice } = useSyncExternalStore(
    session.subscribe,
    session.getSnapshot,
  );
  useEffect(() => session.mount(), [session]);
  const retry = (
    <div className={styles.warning} role="alert">
      {error}
      <Button variant="secondary" onClick={session.reload}>
        刷新奖票
      </Button>
    </div>
  );
  if (!game)
    return (
      <div className={styles.loading}>
        {error ? retry : <LoadingIndicator>正在读取奖票…</LoadingIndicator>}
      </div>
    );
  const cost = price(game, kind);
  const ticket = game.ticket?.kind === kind ? game.ticket : null;
  const playing = !!ticket && !ticket.done;
  const short = cost > 0 && game.balance < cost;
  const table = game.catalog[kind];
  return (
    <section aria-label="摸鱼刮刮乐" className={styles.game}>
      <div className={styles.layout}>
        <div className={styles.main}>
          <div className={styles.balance}>
            <span>
              <Coins size={18} aria-hidden />
              可用积分 <b>{game.balance.toLocaleString()}</b>
            </span>
            <small>{game.free ? '今日小试牛刀首张免费' : '今日免费票已领取'}</small>
          </div>
          <div role="group" aria-label="选择奖票" className={styles.types}>
            {kinds.map((value) => (
              <Button
                key={value}
                variant="secondary"
                aria-pressed={kind === value}
                disabled={!!busy || (playing && kind !== value)}
                onClick={() => session.select(value)}
              >
                {offers[value].name}
                <small>{game.catalog[value].price} 分</small>
              </Button>
            ))}
          </div>
          <Ticket
            key={kind}
            kind={kind}
            tool={tool}
            table={table}
            locked={!!busy || !!error}
            ticket={ticket}
            session={session}
          />
          <div className={styles.actions}>
            <Sound session={session} />
            <ToolPicker tool={tool} choose={session.chooseTool} />
            <Rules kind={kind} />
            <Button
              disabled={!!busy || !!error || (!playing && short)}
              onClick={playing ? session.reveal : session.issue}
            >
              {busy ? (
                <LoadingIndicator compact>
                  {busy === 'issue' ? '出票中…' : busy === 'settle' ? '结算中…' : '刷新中…'}
                </LoadingIndicator>
              ) : playing ? (
                '一键刮开'
              ) : cost === 0 ? (
                '免费领一张'
              ) : (
                (ticket?.done ? '再来一张' : '买一张') + ' · ' + cost + ' 分'
              )}
            </Button>
          </div>
          {error && retry}
          <div role="status" className={styles.feedback}>
            {ticket?.done && '本票奖励 ' + ticket.reward + ' 分，' + changeLabel(ticket) + '。'}
            {notice}
            {!playing && short && !error && !busy && (
              <>
                可用积分不足。
                <Button variant="secondary" onClick={session.reload}>
                  刷新余额
                </Button>
              </>
            )}
          </div>
        </div>
        <Ledger game={game} />
      </div>
    </section>
  );
}
