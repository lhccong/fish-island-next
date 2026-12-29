import { Coins, Package, TreePine, Wheat } from 'lucide-react';
import { civilization, policies, timberCost, type Command, type Policy } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import type { TownLife } from './useSimulation';
import styles from './Management.module.css';

interface Props {
  life: TownLife;
  busy: boolean;
  drafts: boolean;
  resume: (() => void) | null;
  submit: (cmd: Command) => Promise<boolean>;
}
export function Management({ life, busy, drafts, submit, resume }: Props) {
  const { state: s, work: w, works, active, full, remaining, ready, plan } = life;
  const map = civilization(s.map);
  const stage = map.stages.filter(([min]) => s.residents >= min).at(-1)?.[1];

  return (
    <section aria-label="文明经营" className={styles.body}>
      <div>
        <h3>
          {stage}
          <span>
            {s.residents} / {works.housing} 人
          </span>
        </h3>
        <p>
          {map.title} ·{' '}
          {s.residents >= works.housing ? '住房已满，建店可扩容' : '每 4 班可用 6 粮 4 木迎新居民'}
        </p>
      </div>
      <div className={styles.policy} role="group" aria-label="经营方针">
        {(Object.keys(policies) as Policy[]).map((key) => (
          <Button
            key={key}
            variant={s.policy === key ? 'primary' : 'secondary'}
            aria-pressed={s.policy === key}
            disabled={busy}
            onClick={() => {
              if (s.policy !== key) void submit({ type: 'policy', policy: key });
            }}
          >
            {policies[key]}
          </Button>
        ))}
      </div>
      {!active && <p>自治会用贸易公款建店、铺路和升级。优先贸易只生产和出货，保留现有布局。</p>}
      {s.policy === 'grow' && (
        <div className={styles.info}>
          <strong>{plan?.label ?? '产业已齐备'}</strong>
          {plan && (
            <p>
              {!plan.command
                ? '没有可通路的空地，请手动选址'
                : resume
                  ? '自动施工已暂停'
                  : drafts
                    ? '请先保存或撤销道路、围栏草稿'
                    : ready
                      ? '材料齐备，即将施工'
                      : '需要 ' + plan.cost.toLocaleString() + ' 公款和 ' + timberCost + ' 木材'}
            </p>
          )}
          {resume && plan?.command && (
            <div className={styles.balance}>
              <Button disabled={busy || drafts} onClick={resume}>
                继续施工
              </Button>
            </div>
          )}
          {s.lastProject && <small>已完成 · {s.lastProject}</small>}
          <small>仅在经营页施工，离线期间照常生产至金库满。</small>
        </div>
      )}
      <dl className={styles.stock}>
        {[Wheat, TreePine, Package].map((Icon, i) => (
          <div key={i}>
            <dt>
              <Icon size={15} aria-hidden />
              {map.materials[i]}
            </dt>
            <dd>{[s.food, s.wood, s.goods][i]}</dd>
          </div>
        ))}
      </dl>
      <div className={styles.balance}>
        <div>
          <strong>
            <Coins size={16} aria-hidden />
            公款 {s.fund.toLocaleString()}
          </strong>
          <small>
            {s.shift ? '上一班出货 ' + s.sold + ' 件 · +' + s.income + ' 金' : '暂无贸易收入'}
          </small>
        </div>
        <Button
          variant="secondary"
          disabled={busy || !s.fund}
          onClick={() => void submit({ type: 'dividend' })}
        >
          转入金币
        </Button>
      </div>
      {active && (
        <div className={styles.balance}>
          <div>
            <strong>市价 {w.price} 金 / 件</strong>
            <small>{s.hold ? '低于 ' + map.targetPrice + ' 金时囤货' : '每班按市价出货'}</small>
          </div>
          <Button
            variant={s.hold ? 'primary' : 'secondary'}
            aria-pressed={s.hold}
            disabled={busy}
            onClick={() => void submit({ type: 'pricing', hold: !s.hold })}
          >
            等高价
          </Button>
        </div>
      )}
      {active && (
        <div className={styles.info}>
          <strong>
            {full ? '金库已满，收取后复工' : '本班分工'}
            {!full && <span>{remaining} 秒后结算</span>}
          </strong>
          {!full && (
            <>
              <p>
                采粮 {w.foragers} · 伐木 {w.cutters} · 加工 {w.artisans} · 休息 {w.rest}
              </p>
              <p>
                收粮 {w.harvest}，采木 {w.lumber}，口粮消耗 {w.meals}
              </p>
              <p>
                加工 {w.batches} 件，出口 {w.shipped} 件 × {w.price} 金
              </p>
              {w.network.goods > 0 && <p>外岛运入 {w.network.goods} 件货物</p>}
              <small>每件用 2 粮 1 木，库存各限 120 件</small>
            </>
          )}
          {s.arrived && <p>有新居民迁入，消耗 6 粮 4 木</p>}
        </div>
      )}
      {s.policy === 'trade' && <p>优先贸易每班多 2 个出口位，公款可随时转出。</p>}
    </section>
  );
}
