import { CircleHelp } from 'lucide-react';
import { offers, type Kind } from '@/domain/scratch';
import { Button } from '@/shared/ui/Button';
import { Dialog } from '@/shared/ui/Dialog';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import styles from './Scratch.module.css';

export function Rules({ kind }: { kind: Kind }) {
  const { name, rule } = offers[kind];
  return (
    <Dialog
      title={name + '玩法'}
      description="刮奖方式、免费资格与积分结算规则"
      hideDescription
      dismissLabel="关闭玩法"
      showCloseAction={false}
      className={styles.dialog ?? ''}
      trigger={
        <Button variant="secondary">
          <CircleHelp className={styles.help} size={16} aria-hidden />
          玩法说明
        </Button>
      }
    >
      <ScrollArea label="玩法说明" gutter="reserved">
        <div className={styles.rules}>
          <p>
            {rule}。{kind !== 'sea' && '多格命中时奖金相加。'}
            {kind === 'gold' &&
              '锦鲤、宝箱直接获得格内奖金，×2、×5、×10 将该格奖金翻倍至对应倍数，财神鱼获得九格奖金总和。'}
          </p>
          <p>
            刮去单格 65% 的涂层后，该格自动揭开。刮去整票 80% 的涂层后自动结算，也可以一键刮开。
          </p>
          <p>
            北京时间每天首张小试牛刀免费，其他奖票出票时扣除积分。刮完后按整张票结算，奖励可能低于票价。
          </p>
        </div>
      </ScrollArea>
    </Dialog>
  );
}
