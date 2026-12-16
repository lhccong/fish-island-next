import { Coins, Gift, HandHeart, MoonStar, Sunrise } from 'lucide-react';
import { islandKinds, type IslandKind, type IslandSummary } from '@/domain/annual-report';
import styles from './IslandChapter.module.css';

const categories = {
  sponsor: { label: '累计赞助王', icon: HandHeart },
  tipper: { label: '鱼小圈打赏王', icon: Coins },
  early: { label: '早起第一人', icon: Sunrise },
  late: { label: '熬夜冠军', icon: MoonStar },
  packets: { label: '凌晨红包王', icon: Gift },
};

function metricText(kind: IslandKind, metric: string) {
  if (kind === 'early' || kind === 'late') return metric + ' 发言';
  const number = Number(metric);
  if (kind === 'sponsor') {
    return (
      number.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' 元'
    );
  }
  return number.toLocaleString('zh-CN') + (kind === 'tipper' ? ' 积分' : ' 个红包');
}

export function IslandChapter({ records }: Pick<IslandSummary, 'records'>) {
  if (islandKinds.every((key) => !records[key])) {
    return <h3>今年还没有全岛纪录</h3>;
  }
  return (
    <>
      <h3>岛上的年度纪录</h3>
      <dl className={styles.records}>
        {islandKinds.map((kind) => {
          const { label, icon: Icon } = categories[kind];
          const winner = records[kind];
          return (
            <div key={kind}>
              <dt>
                <Icon size={20} aria-hidden />
                {label}
              </dt>
              <dd>
                {winner ? (
                  <>
                    <span>{winner.name}</span>
                    <b>{metricText(kind, winner.metric)}</b>
                  </>
                ) : (
                  <span className={styles.empty}>暂无记录</span>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      <p className={styles.note}>
        早起看早 5 点到中午，夜聊看晚 10 点到早 5 点。凌晨红包只算零点到早 5 点发的。
      </p>
    </>
  );
}
