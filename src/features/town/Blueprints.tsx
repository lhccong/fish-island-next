import { Coins, Grid2X2, LockKeyhole } from 'lucide-react';
import {
  plans,
  kinds,
  siteName,
  buildCost,
  expansionFee,
  allowance,
  canBuild,
  maxBuildingLevel,
  nextSlot,
  rate,
  type Town,
  type Kind,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import type { Grab } from './useGrab';
import type { Arrangement } from './useArrangement';
import styles from './Town.module.css';

export function Blueprints({
  arrangement,
  town,
  reason,
  preview,
  grab,
  inspect,
}: {
  arrangement: Arrangement;
  town: Town;
  reason: string | null;
  preview: (kind: Kind) => void;
  grab: Grab;
  inspect: (id: number) => void;
}) {
  const { used, level, needed, qualified, candidate } = nextSlot(town);
  const full = used >= town.slots;
  const target = town.sites[candidate];
  const fee = expansionFee(town);
  const { plan, busy, message, trigger, cancel, save, start } = arrangement;
  return (
    <div className={styles.palette}>
      {!plan && reason && (
        <p role="alert" className={styles.invalid}>
          {reason}，请重新选址
        </p>
      )}
      <div className={styles.lots}>
        <div className={styles.selection}>
          {plan ? (
            <div role="status">
              <b>整理预览 · 移动 {plan.moved} 栋</b>
              <p>
                净赚 {rate(town)} → {rate({ ...town, sites: plan.sites })} / 分钟
              </p>
              {!!plan.command.added.length && <p>补路 {plan.command.added.length} 格</p>}
            </div>
          ) : (
            <div>
              <b>
                铺位 {used} / {town.slots}
              </b>
              <small>
                Lv.{level} 建筑 {qualified} / {needed} · 达标增开 1 位
              </small>
            </div>
          )}
          <div className={styles.row}>
            <Button
              variant="secondary"
              ref={trigger}
              disabled={busy || !used}
              onClick={plan ? cancel : start}
            >
              {!plan && <Grid2X2 size={14} aria-hidden />}
              {plan ? '取消' : '一键整理'}
            </Button>
            {plan && (
              <Button disabled={busy || !!town.legacyRoads} onClick={() => void save()}>
                保存布局
              </Button>
            )}
          </div>
        </div>
        {plan && town.legacyRoads && (
          <p role="status">当前服务仅支持预览，请在服务更新后重新打开小镇。</p>
        )}
        {message && <p role="status">{message}</p>}
        {plan ? null : full && target ? (
          <div className={styles.selection}>
            <p>
              铺位已满，可升 {candidate + 1} 号{siteName(target)}
            </p>
            <Button variant="secondary" onClick={() => inspect(candidate)}>
              去升级
            </Button>
          </div>
        ) : fee > 0 ? (
          <p>含新铺位费 {fee.toLocaleString()}，拆除后可复用</p>
        ) : (
          <p>同类建筑的最高等级决定可建数量</p>
        )}
      </div>
      {!plan && (
        <div className={styles.plans}>
          {kinds.map((kind) => {
            const spec = plans[kind];
            const { count, limit } = allowance(town, kind);
            const locked = !canBuild(town, kind);
            return (
              <button
                key={kind}
                {...(locked ? {} : grab.bind({ type: 'building', kind, id: null }))}
                type="button"
                disabled={locked}
                className={styles.blueprint}
                aria-label={spec.name}
                onClick={() => preview(kind)}
              >
                <img alt="" src={'/assets/town/' + kind + '.png'} />
                <span>
                  {spec.name}
                  <small>
                    {locked ? (
                      <>
                        <LockKeyhole size={12} aria-hidden />
                        {count < limit
                          ? buildCost(town, kind).toLocaleString()
                          : limit >= maxBuildingLevel
                            ? '已达上限'
                            : '需 Lv.' + (limit + 1)}
                      </>
                    ) : (
                      <>
                        <Coins size={13} aria-hidden />
                        {buildCost(town, kind).toLocaleString()}
                      </>
                    )}
                  </small>
                </span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
