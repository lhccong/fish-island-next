import { useCallback } from 'react';
import type { PetPort } from '@/domain/pet';
import { usePetResource } from './resource';
import { ResourceView } from './Feedback';
import { PanelDialog } from './PanelDialog';
import { TowerScene } from './TowerScene';
import { ChallengerStats } from './ChallengerStats';
import styles from './Tower.module.css';

export function TowerFloor({
  service,
  floor,
  onClose,
}: {
  service: PetPort;
  floor: number;
  onClose: () => void;
}) {
  const load = useCallback(
    (signal: AbortSignal) => service.towerFloor(floor, signal),
    [service, floor],
  );
  const resource = usePetResource(load);
  return (
    <PanelDialog
      title={`第 ${floor} 层守卫`}
      description="查看守卫属性，为下一次挑战做好准备。"
      hideDescription
      loading={resource.state.status === 'loading'}
      onClose={onClose}
    >
      <ResourceView state={resource.state} reload={resource.reload}>
        {(monster) => (
          <div className={styles.encounter}>
            <TowerScene floor={floor} guard={monster} />
            <div className={styles.details}>
              <ChallengerStats fighter={monster} />
            </div>
          </div>
        )}
      </ResourceView>
    </PanelDialog>
  );
}
