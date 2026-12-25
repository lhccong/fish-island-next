import { RotateCw } from 'lucide-react';
import { facingNames, type Facing } from '@/domain/town';
import { Button } from '@/shared/ui/Button';
export function TurnButton({
  facing,
  busy,
  onTurn,
}: {
  facing: Facing;
  busy: boolean;
  onTurn: () => void;
}) {
  return (
    <Button variant="secondary" disabled={busy} onClick={onTurn} title="顺时针转动 90°">
      <RotateCw size={15} aria-hidden />
      转向 · 朝{facingNames[facing]}
    </Button>
  );
}
