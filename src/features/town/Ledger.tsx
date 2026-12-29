import { useContext } from 'react';
import { TownPetContext } from './companion';
import { TownSync } from './sync';
import { BookOpen, Anchor, Vault } from 'lucide-react';
import {
  budget,
  capacity,
  earningTime,
  harborCost,
  maxVault,
  vaultCost,
  vaultHours,
  type Town,
  type Command,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import styles from './Ledger.module.css';

type Props = { town: Town; now: number; busy: boolean; submit: (cmd: Command) => Promise<boolean> };
const signed = (value: number) => (value ? (value > 0 ? '+' : '') + value.toLocaleString() : '0');

export function Ledger({ town, now, busy, submit }: Props) {
  const petName = useContext(TownPetContext)?.name ?? '宠物';
  const sync = useContext(TownSync);
  const b = budget(town);
  const bill = harborCost(town.harbor);
  const price = vaultCost(town.vault);
  const minutes = Math.ceil((capacity(town) - town.elapsed - earningTime(town, now)) / 60000);
  return (
    <Dialog
      title="小镇账本"
      description="经营收支、建设项目与最近的金币流水"
      hideDescription
      className={styles.dialog ?? ''}
      dismissLabel="关闭账本"
      showCloseAction={false}
      trigger={
        <Button variant="secondary">
          <BookOpen size={15} aria-hidden />
          账本
        </Button>
      }
    >
      {sync}
      <ScrollArea gutter="reserved" label="账本明细" className={styles.scroll ?? ''}>
        <div className={styles.sheet}>
          <h3>
            每分钟净收益 <strong>{signed(b.net)}</strong>
          </h3>
          <dl>
            {(
              [
                ['建筑营业额', b.gross],
                ['设施维护', -b.maintenance],
                ['员工工资', -b.wages],
                [petName, b.pet],
                ['码头贸易', b.harbor],
                ...(b.projects ? [['镇闻项目', b.projects] as const] : []),
              ] as const
            ).map(([name, value], index) => (
              <div key={index}>
                <dt>{name}</dt>
                <dd>{signed(value)}</dd>
              </div>
            ))}
          </dl>
          <section>
            <div>
              <b>
                <Vault size={16} aria-hidden />
                金库 · {vaultHours(town.vault)} 小时
              </b>
              <p>
                {minutes
                  ? '约 ' +
                    (minutes >= 60 ? Math.floor(minutes / 60) + ' 小时 ' : '') +
                    (minutes % 60 ? (minutes % 60) + ' 分钟' : '') +
                    '后存满'
                  : '已存满，收取后继续累计'}
              </p>
            </div>
            {town.vault < maxVault ? (
              <Button
                disabled={busy || town.coins < price}
                onClick={() => void submit({ type: 'vault' })}
              >
                扩容 2 小时 · {price.toLocaleString()}
              </Button>
            ) : (
              <b>已满级</b>
            )}
          </section>
          <section>
            <div>
              <b>
                <Anchor size={16} aria-hidden />
                码头 Lv.{town.harbor}
              </b>
              <p>
                {b.harborGain
                  ? '每种产业 +3，升级净增 ' + b.harborGain + ' / 分钟'
                  : '建造第一栋建筑后开启贸易'}
              </p>
            </div>
            <Button
              disabled={busy || !b.harborGain || town.coins < bill}
              onClick={() => void submit({ type: 'harbor' })}
            >
              升级码头 {bill.toLocaleString()}
            </Button>
          </section>
          <h3>
            最近收支 <span>余额 {town.coins.toLocaleString()}</span>
          </h3>
          {town.ledger.length ? (
            <dl>
              {town.ledger.map(({ label, at, amount }, i) => (
                <div key={i}>
                  <dt>
                    <time title={new Date(at).toLocaleString()}>
                      {new Date(at).toLocaleTimeString('zh-CN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: false,
                      })}
                    </time>
                    {label === '培养橘子' || label === '培养宠物' ? '培养' + petName : label}
                  </dt>
                  <dd>{signed(amount)}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <p>暂无流水，建造或收取后会记录在这里。</p>
          )}
        </div>
      </ScrollArea>
    </Dialog>
  );
}
