import { Anchor, Coins, Crown, Fish, Gem, Shell, Star, Waves } from 'lucide-react';
import {
  offers,
  symbols,
  type Kind,
  type Tool,
  type Offer,
  type ScratchState,
} from '@/domain/scratch';
import type { ScratchSession } from './session';
import { brushes, toolImage } from './tools';
import { useFoil } from './useFoil';
import styles from './Ticket.module.css';

const icons = [Fish, Shell, Gem, Waves, Coins, Star, Anchor, Crown];
const blank: string[] = [];
const stamps = ['今天宜摸鱼', '明天再暴富', '财运在路上', '先去喝杯茶', '好运潜水中'];
export function Ticket({
  kind,
  tool,
  ticket,
  table,
  locked,
  session,
}: {
  kind: Kind;
  tool: Tool;
  table: Offer;
  locked: boolean;
  ticket: ScratchState['ticket'];
  session: ScratchSession;
}) {
  const active = !locked && !!ticket && !ticket.done;
  const offer = offers[kind];
  const marks = ticket?.marks ?? blank;
  const { handlers, dust } = useFoil(ticket?.id ?? 0, marks, active, session, brushes[tool]);
  const maximum = table.prizes.at(-1)!.amount;
  const jackpot = !!ticket?.done && ticket.reward >= table.price * 5;
  return (
    <div className={styles.frame} data-kind={kind}>
      <article
        className={styles.paper}
        aria-label={offer.name + '奖票'}
        onDragStart={active ? (event) => event.preventDefault() : undefined}
        key={ticket?.id ?? 'preview'}
      >
        <header className={styles.banner}>
          <small>摸鱼岛 / {table.price} 分票</small>
          <h2>{offer.name}</h2>
          <div>
            最高可中 <strong>{maximum}</strong> 分
          </div>
        </header>
        <div className={styles.play}>
          <p>{offer.rule}</p>
          <div
            className={styles.field}
            {...handlers}
            data-active={active}
            style={
              active ? { cursor: 'url("' + toolImage(tool) + '") 20 20, crosshair' } : undefined
            }
            role="group"
            aria-label="刮奖区"
          >
            {kind !== 'sea' && <strong className={styles.lucky}>幸运号码</strong>}
            {Array.from({ length: kind === 'sea' ? 9 : 11 }, (_, i) => {
              const cell = ticket?.cells[i];
              const uncovered = marks[i] === '*';
              const lucky = kind !== 'sea' && i < 2;
              const Icon = cell && kind === 'sea' ? icons[symbols.indexOf(cell.label)] : undefined;
              const won =
                uncovered &&
                cell?.win &&
                (ticket?.done ||
                  (!lucky &&
                    kind !== 'sea' &&
                    ticket?.cells
                      .slice(0, 2)
                      .some((number, j) => number.label === cell.label && marks[j] === '*')));
              return (
                <div key={i} className={styles.cell} data-lucky={lucky} data-win={won || undefined}>
                  {cell && (
                    <div aria-hidden={!uncovered} className={styles.value}>
                      {Icon ? (
                        <Icon aria-label={cell.label} strokeWidth={2.3} />
                      ) : (
                        <b>{cell.label}</b>
                      )}
                      {!lucky && <span>{cell.amount} 分</span>}
                    </div>
                  )}
                  {!ticket?.done && <canvas width={240} height={144} aria-hidden="true" />}
                </div>
              );
            })}
            {active && (
              <span className={styles.pointer} ref={dust} aria-hidden="true">
                <img src={toolImage(tool)} alt="" width={36} height={36} />
              </span>
            )}
          </div>
        </div>
        <footer className={styles.stub}>
          <div>
            <span aria-hidden="true" className={styles.barcode} />
            <small>{ticket ? 'NO. ' + String(ticket.id).padStart(8, '0') : 'FISH ISLAND'}</small>
          </div>
          {ticket?.done ? (
            <strong className={styles.stamp} data-won={!!ticket.reward}>
              {ticket.reward ? '中奖 +' + ticket.reward : stamps[ticket.id % stamps.length]}
            </strong>
          ) : (
            <span>{ticket ? '用手指或鼠标刮开' : '票面预览'}</span>
          )}
        </footer>
        {jackpot && (
          <div className={styles.rain} aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i
                key={i}
                style={{ left: ((i * 37) % 96) + '%', animationDelay: ((i * 3) % 7) * 0.1 + 's' }}
              />
            ))}
          </div>
        )}
      </article>
    </div>
  );
}
