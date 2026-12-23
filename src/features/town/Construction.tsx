import { useState, useRef } from 'react';
import { ArrowLeftRight, Coins, Trash2 } from 'lucide-react';
import {
  plans,
  kinds,
  people,
  revenue,
  siteName,
  upgradeCost,
  type Kind,
  type Town,
  type Command,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import styles from './Town.module.css';

import type { Grab } from './useGrab';
interface Props {
  grab: Grab;
  town: Town;
  plot: number;
  reason: string | null;
  preview: (kind: Kind | null) => void;
  onMove: () => void;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}
export function Construction({ grab, town, plot, reason, preview, onMove, submit, busy }: Props) {
  const [confirm, ask] = useState(false);
  const remove = useRef<HTMLButtonElement>(null);
  const site = town.sites[plot];
  if (!site) {
    return (
      <div className={styles.palette}>
        {reason && (
          <p role="alert" className={styles.invalid}>
            {reason}，请重新选址
          </p>
        )}
        <div className={styles.plans}>
          {kinds.map((kind) => {
            const spec = plans[kind];
            return (
              <button
                key={kind}
                {...grab.bind({ type: 'building', kind, id: null })}
                type="button"
                className={styles.blueprint}
                aria-label={spec.name}
                onClick={() => preview(kind)}
              >
                <img alt="" src={'/assets/town/' + kind + '.png'} />
                <span>
                  {spec.name}
                  <small>
                    <Coins size={13} aria-hidden />
                    {spec.cost}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }
  const spec = plans[site.kind];
  const refund = spec.cost / 2;
  const partner = plans[spec.partner].name;
  return (
    <div className={styles.detail}>
      <div className={styles.profile}>
        <img alt="" src={'/assets/town/' + site.kind + '.png'} />
        <div>
          <h3>{siteName(site)}</h3>
          <p>
            {spec.sector} · +{revenue(town, plot)} / 分钟
          </p>
          <p>
            {site.worker === null
              ? '暂无员工，可在员工页安排'
              : people[site.worker]!.name + ' · Lv.' + town.levels[site.worker]}
          </p>
        </div>
      </div>
      <div className={styles.upgrades}>
        <p>
          范围内每有一座{partner}，每分钟多赚 {site.branch === 'cluster' ? 30 : 10} 金币。
        </p>
        {!site.branch && (
          <>
            <h3>
              改建方向 <small>{town.coins < upgradeCost ? '金币不足' : '二选一'}</small>
            </h3>
            {(['solo', 'cluster'] as const).map((branch) => (
              <div className={styles.selection} key={branch}>
                <div>
                  <b>{spec[branch]}</b>
                  <p>{branch === 'solo' ? '固定增收 16 / 分钟' : '联动加成提高至 30'}</p>
                </div>
                <Button
                  aria-label={'改建为' + spec[branch]}
                  disabled={busy || town.coins < upgradeCost}
                  onClick={() => void submit({ type: 'upgrade', plot, branch })}
                >
                  改建 {upgradeCost}
                </Button>
              </div>
            ))}
          </>
        )}
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" ref={remove} disabled={busy} onClick={() => ask(true)}>
          <Trash2 size={14} aria-hidden />
          拆除
        </Button>
        <Button variant="secondary" onClick={onMove}>
          <ArrowLeftRight size={14} aria-hidden />
          搬迁
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title={'拆除' + siteName(site) + '？'}
          description={'返还 ' + refund + ' 金币。改建进度将丢失，在岗员工会回到待命状态。'}
          returnFocusRef={remove}
          confirmLabel="确认拆除"
          errorMessage="拆除失败，请重试"
          onConfirm={() => void submit({ type: 'remove', plot })}
          onClose={() => ask(false)}
        />
      )}
    </div>
  );
}
