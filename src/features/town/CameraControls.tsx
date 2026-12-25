import { LocateFixed, Minus, Plus } from 'lucide-react';
import type { useCamera } from './useCamera';
import styles from './Map.module.css';

export function CameraControls({ camera }: { camera: ReturnType<typeof useCamera> }) {
  const { view, zoom, min, max } = camera;
  return (
    <div className={styles.camera}>
      <button
        type="button"
        aria-label="缩小地图"
        disabled={view.scale <= min}
        onClick={() => zoom(1 / 1.25)}
      >
        <Minus size={18} />
      </button>
      <button type="button" aria-label="回到镇中心" title="回到镇中心" onClick={() => zoom(0)}>
        <LocateFixed size={18} />
      </button>
      <button
        type="button"
        aria-label="放大地图"
        disabled={view.scale >= max}
        onClick={() => zoom(1.25)}
      >
        <Plus size={18} />
      </button>
    </div>
  );
}
