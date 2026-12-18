import { useCallback } from 'react';
import { Crown, Trophy } from 'lucide-react';
import type { PetPort, TowerRank } from '@/domain/pet';
import { usePetResource } from './resource';
import { ResourceView } from './Feedback';
import { PanelDialog } from './PanelDialog';
import { PetRankRow } from './PetRankRow';
import { RankAvatar } from './RankAvatar';
import styles from './TowerRanks.module.css';

export function TowerRanks({
  service,
  userId,
  onClose,
}: {
  service: PetPort;
  userId: string;
  onClose: () => void;
}) {
  const load = useCallback((signal: AbortSignal) => service.towerRanks(signal), [service]);
  const resource = usePetResource(load);
  return (
    <PanelDialog
      title="爬塔排行"
      description="按历史最高通关层数展示前 20 名。"
      hideDescription
      loading={resource.state.status === 'loading'}
      onClose={onClose}
    >
      <ResourceView state={resource.state} reload={resource.reload}>
        {(ranks) =>
          ranks.length ? (
            <TowerStandings ranks={ranks} userId={userId} />
          ) : (
            <div className={styles.empty}>
              <Trophy size={40} aria-hidden="true" />
              <p>还没有通关记录，登塔留下你的第一步。</p>
            </div>
          )
        }
      </ResourceView>
    </PanelDialog>
  );
}

function TowerStandings({ ranks, userId }: { ranks: TowerRank[]; userId: string }) {
  const mine = ranks.find((entry) => entry.userId === userId);
  const podium = ranks.filter((entry) => entry.rank <= 3);
  const rest = ranks.filter((entry) => entry.rank > 3);
  return (
    <>
      <div className={styles.summary}>
        <span>历史最高通关 · 前 20 名</span>
        <strong>{mine ? `我的排名  第 ${mine.rank} 名 · ${mine.floor} 层` : '暂未上榜'}</strong>
      </div>
      {podium.length > 0 && (
        <ol className={styles.podium} aria-label="爬塔前三名">
          {podium.map((entry) => {
            const name = entry.name.trim() || '未命名伙伴';
            return (
              <li key={entry.userId} data-place={entry.rank} value={entry.rank}>
                <div className={styles.medal}>
                  {entry.rank === 1 && <Crown size={32} aria-hidden="true" />}
                  <RankAvatar name={name} avatar={entry.avatar} petName={name} />
                  <b aria-label={`第 ${entry.rank} 名`}>{entry.rank}</b>
                </div>
                <strong title={name}>
                  {name}
                  {entry.userId === userId ? '（我）' : ''}
                </strong>
                <span className={styles.score}>{entry.floor} 层</span>
              </li>
            );
          })}
        </ol>
      )}
      {!!rest.length && (
        <ol className={styles.list} start={rest[0]?.rank}>
          {rest.map((entry) => (
            <PetRankRow
              key={entry.userId}
              rank={entry.rank}
              name={entry.name}
              avatar={entry.avatar}
              mine={entry.userId === userId}
              metric={`${entry.floor} 层`}
            />
          ))}
        </ol>
      )}
    </>
  );
}
