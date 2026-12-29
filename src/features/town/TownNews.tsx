import { TownPetContext } from './companion';
import { TownSync } from './sync';
import { useContext, useRef, useState } from 'react';
import { CalendarClock, Mail, MailOpen, Coins } from 'lucide-react';
import { todayEvent, projects, stories, type Choice, type Town, type Command } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { LoadingIndicator } from '@/shared/ui/LoadingIndicator';
import styles from './TownNews.module.css';

type Props = { town: Town; day: number; busy: boolean; submit: (cmd: Command) => Promise<boolean> };
const date = (day: number) =>
  new Date(day * 86400000).toISOString().slice(0, 10).replaceAll('-', '.');
const signed = (amount: number) => (amount > 0 ? '+' : '') + amount.toLocaleString() + ' 金币';
function effect(option: Choice) {
  if (option.days) return option.days + ' 天后回信';
  if (option.project)
    return projects[option.project].name + ' +' + projects[option.project].gain + ' / 分钟';
  if (option.key === 'detour') return '行人绕道';
  return '当日结清';
}
function resolved(item: Town['story']['history'][number]) {
  const event = stories[item.id]!;
  return { event, option: event.choices.find((c) => c.key === item.choice)! };
}
function RecordBook({ town, day }: { town: Town; day: number }) {
  const pet = useContext(TownPetContext)?.name ?? '小伙伴';
  const { history, queue, projects: owned } = town.story;
  const past = history.filter((h) => h.day !== day);
  const pending = queue.filter((m, i) => i !== 0 || m.day > day || history[0]?.day === day);
  return (
    <>
      {pending.length > 0 && (
        <section>
          <h3>
            <CalendarClock size={16} aria-hidden />
            等候回信
          </h3>
          {pending.map((m) => (
            <div key={m.id} className={styles.line}>
              <span>{stories[m.id]!.title}</span>
              <time>{m.day <= day ? '已到达，等候处理' : date(m.day)}</time>
            </div>
          ))}
        </section>
      )}
      {owned.length > 0 && (
        <section>
          <h3>常驻项目</h3>
          {owned.map((id) => (
            <div className={styles.line} key={id}>
              {projects[id].name}
              <span>+{projects[id].gain} / 分钟</span>
            </div>
          ))}
        </section>
      )}
      {past.length > 0 && (
        <section>
          <h3>小镇往事</h3>
          {past.map((item) => {
            const { event, option } = resolved(item);
            return (
              <article key={item.day}>
                <div className={styles.line}>
                  <b>{event.title}</b>
                  <time>{date(item.day)}</time>
                </div>
                <div>
                  {option.label}
                  {option.amount ? ' · ' + signed(option.amount) : ''}
                </div>
                <p>{option.result.replaceAll('{pet}', () => pet)}</p>
              </article>
            );
          })}
        </section>
      )}
    </>
  );
}

export function TownNews({ town, day, busy, submit }: Props) {
  const pet = useContext(TownPetContext)?.name ?? '小伙伴';
  const viewport = useRef<HTMLDivElement>(null);
  const [saving, setSaving] = useState('');
  const [open, toggle] = useState(false);
  const sync = useContext(TownSync);
  const id = todayEvent(town, day);
  const last = town.story.history[0];
  const done = last?.day === day ? resolved(last) : null;
  const event = id ? stories[id] : done?.event;
  async function choose(key: string) {
    if (!id || busy) return;
    setSaving(key);
    const ok = await submit({ type: 'resolveEvent', id, day, choice: key });
    setSaving('');
    if (ok && viewport.current) {
      viewport.current.scrollTop = 0;
      viewport.current.focus();
    }
  }
  return (
    <Dialog
      title="小镇纪事"
      description="每天可决定一件事，按北京时间更新。"
      hideDescription
      className={styles.dialog ?? ''}
      dismissLabel="关闭镇闻"
      showCloseAction={false}
      open={open}
      onOpenChange={toggle}
      trigger={
        <Button
          variant={id ? 'primary' : 'secondary'}
          aria-label={id ? '镇闻，有新事件' : '镇闻'}
          title={event?.title}
        >
          {id ? <Mail size={16} aria-hidden /> : <MailOpen size={16} aria-hidden />}镇闻
          {id && <span className={styles.headline}>{event?.title}</span>}
        </Button>
      }
    >
      {sync}
      {open && (
        <ScrollArea
          gutter="reserved"
          label="镇闻内容"
          className={styles.scroll ?? ''}
          viewportRef={viewport}
        >
          <div className={styles.sheet}>
            {event ? (
              <>
                <div className={styles.lead}>
                  <img alt="" src={'/assets/town/' + event.sprite + '.png'} />
                  <div>
                    <span>
                      {done ? '今日已处理' : event.category} · {date(day)}
                    </span>
                    <h3>{event.title}</h3>
                  </div>
                </div>
                {done ? (
                  <div role="status" className={styles.result}>
                    <b>
                      {done.option.label}
                      {done.option.amount ? ' · ' + signed(done.option.amount) : ''}
                    </b>
                    <p>{done.option.result.replaceAll('{pet}', () => pet)}</p>
                  </div>
                ) : (
                  <>
                    <p className={styles.story}>{event.text.replaceAll('{pet}', () => pet)}</p>
                    <div className={styles.line}>
                      <b>你的决定</b>
                      <span>
                        <Coins size={15} aria-hidden />
                        余额 {town.coins.toLocaleString()}
                      </span>
                    </div>
                    {event.choices.map((option) => {
                      const poor = town.coins + option.amount < 0;
                      return (
                        <div className={styles.option} key={id + ':' + option.key}>
                          <Button
                            variant="secondary"
                            disabled={poor || busy}
                            onClick={() => void choose(option.key)}
                          >
                            {saving === option.key && !sync ? (
                              <LoadingIndicator compact>正在保存…</LoadingIndicator>
                            ) : (
                              option.label
                            )}
                          </Button>
                          <div>
                            <b>
                              {option.amount ? signed(option.amount) : '免费'}
                              {poor ? ' · 不足' : ''}
                            </b>
                            <small>{effect(option)}</small>
                          </div>
                        </div>
                      );
                    })}
                  </>
                )}
              </>
            ) : (
              <p>建好第一栋建筑，就会有访客来镇上。</p>
            )}
            <p className={styles.note}>
              {done ? '明天再来看看新消息。' : '每天可决定一件事，按北京时间更新。'}
            </p>
            <RecordBook town={town} day={day} />
          </div>
        </ScrollArea>
      )}
    </Dialog>
  );
}
