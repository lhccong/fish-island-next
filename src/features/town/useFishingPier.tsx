import { useState, useRef } from 'react';
import { FishingRod } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import type { Town, Command } from '@/domain/town';
import { Angler } from './Angler';
import { FishingDialog } from './FishingDialog';
import type { useCamera } from './useCamera';
import styles from './Map.module.css';

const pier = { x: 1180, y: 510 };
export function useFishingPier(
  { screen, view, reveal }: ReturnType<typeof useCamera>,
  town: Town,
  guest: boolean,
  busy: boolean,
  submit: (cmd: Command) => Promise<boolean>,
  fishingRequest: string | null,
) {
  const [fishing, setFishing] = useState(false);
  const [dismissed, dismiss] = useState<string | null>(null);
  const requested = fishingRequest !== null && fishingRequest !== dismissed;
  const angler = useRef<HTMLButtonElement>(null);
  return {
    marker: (
      <button
        type="button"
        className={styles.angler}
        ref={angler}
        style={{ ...screen(pier), width: Math.max(44, 36 * view.scale) }}
        aria-label="渔夫阿海，开始钓鱼"
        aria-haspopup="dialog"
        onFocus={() => reveal(pier)}
        onClick={() => setFishing(true)}
        disabled={busy}
      >
        <span>钓鱼</span>
        <Angler />
      </button>
    ),
    locate: (
      <Button
        variant="secondary"
        onClick={() => {
          reveal(pier);
          angler.current?.focus({ preventScroll: true });
        }}
      >
        <FishingRod size={16} aria-hidden />
        去码头
      </Button>
    ),
    dialog: (fishing || requested) && (
      <FishingDialog
        data={town.fishing}
        guest={guest}
        offset={town.clockOffset ?? 0}
        salePoints={town.salePoints ?? 0}
        coins={town.coins}
        submit={submit}
        busy={busy}
        returnFocusRef={angler}
        close={() => {
          dismiss(fishingRequest);
          setFishing(false);
        }}
      />
    ),
  };
}
