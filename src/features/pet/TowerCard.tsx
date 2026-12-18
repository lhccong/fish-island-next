import { useCallback, useState } from 'react';
import { ChevronRight, Coins, Heart, RefreshCw, Sword, Swords, Trophy } from 'lucide-react';
import type { BattleTarget, PetPort } from '@/domain/pet';
import { Button } from '@/shared/ui/Button';
import { usePetResource } from './resource';
import { ResourceView } from './Feedback';
import { TowerRanks } from './TowerRanks';
import { TowerFloor } from './TowerFloor';
import { TowerScene } from './TowerScene';
import { TowerRoute } from './TowerRoute';
import styles from './Tower.module.css';

export function TowerCard({
  service,
  userId,
  onSelect,
}: {
  service: PetPort;
  userId: string;
  onSelect: (target: BattleTarget) => void;
}) {
  const load = useCallback((signal: AbortSignal) => service.tower(signal), [service]);
  const resource = usePetResource(load);
  const [ranking, setRanking] = useState(false);
  const [floor, setFloor] = useState<number | null>(null);
  return (
    <>
      <Button className={styles.ranking} aria-haspopup="dialog" onClick={() => setRanking(true)}>
        <Trophy size={20} aria-hidden="true" />
        爬塔排行
        <ChevronRight size={15} aria-hidden="true" />
      </Button>
      <div className={styles.content}>
        <ResourceView state={resource.state} reload={resource.reload}>
          {(tower) => {
            const guard = tower.completed ? null : tower.next;
            return (
              <>
                <section className={styles.encounter}>
                  <TowerScene floor={tower.nextFloor} guard={guard} progress={tower} />
                  <div className={styles.console}>
                    {guard ? (
                      <dl className={styles.stats}>
                        <div>
                          <dt>
                            <Heart size={16} aria-hidden="true" />
                            守卫生命
                          </dt>
                          <dd>{guard.health}</dd>
                        </div>
                        <div>
                          <dt>
                            <Sword size={16} aria-hidden="true" />
                            攻击
                          </dt>
                          <dd>{guard.attack}</dd>
                        </div>
                        <div>
                          <dt>
                            <Coins size={16} aria-hidden="true" />
                            通关奖励
                          </dt>
                          <dd>
                            {guard.reward} <small>积分</small>
                          </dd>
                        </div>
                      </dl>
                    ) : (
                      <p>
                        {tower.completed
                          ? '当前开放的全部试炼已完成。'
                          : '暂无下一层守卫资料，请刷新重试。'}
                      </p>
                    )}
                    <div className={styles.actions}>
                      <Button variant="secondary" onClick={resource.reload}>
                        <RefreshCw size={15} aria-hidden="true" />
                        刷新进度
                      </Button>
                      {guard && (
                        <Button onClick={() => onSelect({ kind: 'tower' })}>
                          <Swords size={16} aria-hidden="true" />
                          开始试炼
                        </Button>
                      )}
                    </div>
                  </div>
                </section>
                <TowerRoute progress={tower} onPreview={setFloor} />
              </>
            );
          }}
        </ResourceView>
      </div>
      {ranking && (
        <TowerRanks service={service} userId={userId} onClose={() => setRanking(false)} />
      )}
      {floor !== null && (
        <TowerFloor service={service} floor={floor} onClose={() => setFloor(null)} />
      )}
    </>
  );
}
