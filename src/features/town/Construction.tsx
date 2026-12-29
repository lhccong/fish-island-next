import { BuildingArt } from './BuildingArt';
import { TurnButton } from './TurnButton';
import { useState, useRef } from 'react';
import { ArrowLeftRight, Trash2 } from 'lucide-react';
import {
  plans,
  nextSlot,
  allowance,
  people,
  improveCost,
  maxBuildingLevel,
  refund,
  shop,
  siteName,
  upgradeCost,
  type Kind,
  type Town,
  type Command,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog';
import styles from './Town.module.css';

import { Blueprints } from './Blueprints';
import type { Grab } from './useGrab';
import type { Arrangement } from './useArrangement';
interface Props {
  arrangement: Arrangement;
  grab: Grab;
  inspect: (plot: number) => void;
  town: Town;
  plot: number;
  reason: string | null;
  preview: (kind: Kind | null) => void;
  onDelegate: () => void;
  onMove: () => void;
  submit: (cmd: Command) => Promise<boolean>;
  busy: boolean;
}
export function Construction({
  arrangement,
  grab,
  inspect,
  town,
  plot,
  reason,
  preview,
  onDelegate,
  onMove,
  submit,
  busy,
}: Props) {
  const [confirm, ask] = useState(false);
  const remove = useRef<HTMLButtonElement>(null);
  const site = town.sites[plot];
  if (!site)
    return (
      <Blueprints
        arrangement={arrangement}
        town={town}
        reason={reason}
        preview={preview}
        grab={grab}
        inspect={inspect}
      />
    );
  const spec = plans[site.kind];
  const { level, needed, qualified } = nextSlot(town);
  const { limit } = allowance(town, site.kind);
  const income = shop(town, site);
  const cost = improveCost(site.level);
  const gain = shop(town, { ...site, level: site.level + 1 }).net - income.net;
  const partner = plans[spec.partner].name;
  return (
    <div className={styles.detail}>
      <div className={styles.profile}>
        <BuildingArt kind={site.kind} facing={site.facing} />
        <div>
          <h3>
            {siteName(site)} <small>Lv.{site.level}</small>
          </h3>
          <p>
            {spec.sector} · 净赚 {income.net} / 分钟
          </p>
          <p>
            {site.worker === null
              ? '暂无员工，可在员工页安排'
              : people[site.worker]!.name + ' · Lv.' + town.levels[site.worker]}
          </p>
        </div>
        <TurnButton
          facing={site.facing ?? 0}
          busy={busy}
          onTurn={() => void submit({ type: 'rotate', plot })}
        />
      </div>
      <div className={styles.upgrades}>
        <div className={styles.selection}>
          <p>用公款和木材</p>
          <Button disabled={busy} onClick={onDelegate}>
            {town.simulation.policy === 'grow' ? '继续自治建设' : '交给居民扩建'}
          </Button>
        </div>
        <p>
          营业额 {income.gross} − 维护 {income.maintenance} − 工资 {income.wages}
        </p>
        <p>
          {partner}联动 {income.links}/3 · 每座 +{site.branch === 'cluster' ? 6 : 2} / 分钟
        </p>
        <p role="status">
          已解锁 {town.slots} 个铺位 · {spec.name}限建 {limit} 座
        </p>
        {site.level < level && (
          <p>
            再有 {needed - qualified} 座升至 Lv.{level}，解锁第 {town.slots + 1} 个铺位
          </p>
        )}
        {site.level < maxBuildingLevel ? (
          <div className={styles.selection}>
            <div>
              <b>升至 Lv.{site.level + 1}</b>
              <p>
                净增 {gain} / 分钟{site.level === limit ? ' · 同类上限 +1' : ''}
              </p>
            </div>
            <Button
              disabled={busy || town.coins < cost}
              onClick={() => void submit({ type: 'improve', plot })}
            >
              升级 {cost.toLocaleString()}
            </Button>
            {town.coins < cost && <p>还差 {(cost - town.coins).toLocaleString()} 金币</p>}
          </div>
        ) : (
          <b>建筑已满级</b>
        )}
        {!site.branch && (
          <>
            <h3>
              改建方向 <small>{town.coins < upgradeCost ? '金币不足' : '二选一'}</small>
            </h3>
            {(['solo', 'cluster'] as const).map((branch) => (
              <div className={styles.selection} key={branch}>
                <div>
                  <b>{spec[branch]}</b>
                  <p>
                    {branch === 'solo'
                      ? '固定增收 5 / 分钟'
                      : '每座额外 +4，当前 +' + (shop(town, { ...site, branch }).net - income.net)}
                  </p>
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
        <Button variant="secondary" disabled={busy} onClick={onMove}>
          <ArrowLeftRight size={14} aria-hidden />
          搬迁
        </Button>
      </div>
      {confirm && (
        <ConfirmDialog
          title={'拆除' + siteName(site) + '？'}
          description={
            '返还 ' + refund(site) + ' 金币。铺位保留，升级和改建费用不退，员工回到待命状态。'
          }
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
