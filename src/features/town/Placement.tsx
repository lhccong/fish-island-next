import { BuildingArt } from './BuildingArt';
import { TurnButton } from './TurnButton';
import {
  buildCost,
  expansionFee,
  buildingGain,
  plans,
  type Facing,
  type Point,
  type Kind,
  type Town,
} from '@/domain/town';
import { Button } from '@/shared/ui/Button';
import styles from './Town.module.css';

interface Props {
  facing: Facing;
  onTurn: () => void;
  town: Town;
  kind: Kind;
  at: Point | null;
  reason: string | null;
  moving: boolean;
  busy: boolean;
  onAccept: () => void;
  onCancel: () => void;
}
export function Placement({
  facing,
  onTurn,
  town,
  kind,
  at,
  reason,
  moving,
  busy,
  onAccept,
  onCancel,
}: Props) {
  const spec = plans[kind];
  const cost = buildCost(town, kind);
  const fee = expansionFee(town);
  const short = !moving && town.coins < cost;
  return (
    <div className={styles.placement}>
      <div className={styles.row}>
        <BuildingArt kind={kind} facing={facing} />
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
          {!moving && fee > 0 && (
            <p>
              建造 {spec.cost} + 永久铺位 {fee.toLocaleString()}
            </p>
          )}
          {short && <p>还差 {(cost - town.coins).toLocaleString()} 金币</p>}
        </div>
      </div>
      <div className={styles.actions}>
        <TurnButton facing={facing} busy={busy} onTurn={onTurn} />
        <Button variant="secondary" onClick={onCancel}>
          取消
        </Button>
        <Button disabled={busy || !at || !!reason || short} onClick={onAccept}>
          {moving ? '确认搬迁' : '建造 ' + cost.toLocaleString()}
        </Button>
      </div>
    </div>
  );
}
