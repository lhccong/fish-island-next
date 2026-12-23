import { buildingGain, plans, type Point, type Kind, type Town } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import styles from './Town.module.css';

interface Props {
  town: Town;
  kind: Kind;
  at: Point | null;
  reason: string | null;
  moving: boolean;
  busy: boolean;
  onAccept: () => void;
  onCancel: () => void;
}
export function Placement({ town, kind, at, reason, moving, busy, onAccept, onCancel }: Props) {
  const spec = plans[kind];
  const short = !moving && town.coins < spec.cost;
  return (
    <div className={styles.placement}>
      <div className={styles.row}>
        <img alt="" src={'/assets/town/' + kind + '.png'} />
        <div role="status">
          <b>
            {spec.name}
            {at && !moving && !reason ? ' · +' + buildingGain(town, at, kind) + ' / 分钟' : ''}
          </b>
          <p className={reason ? styles.invalid : ''}>
            {reason
              ? reason + '，请重新选址'
              : moving
                ? '点空地预览，点其他建筑互换'
                : '点草地选址，可与' + plans[spec.partner].name + '联动'}
          </p>
        </div>
      </div>
      <div className={styles.actions}>
        <Button variant="secondary" onClick={onCancel}>
          取消
        </Button>
        <Button disabled={busy || !at || !!reason || short} onClick={onAccept}>
          {moving ? '确认搬迁' : short ? '金币不足' : '建造 ' + spec.cost}
        </Button>
      </div>
    </div>
  );
}
