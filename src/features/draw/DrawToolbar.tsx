import { Eraser, Undo2, Trash2 } from 'lucide-react';
import { Button } from '@/shared/ui/Button';
import { Slider } from '@/shared/ui/Slider';
import { DrawPaintPicker } from './DrawPaintPicker';
import { BrushSample } from './BrushSample';
import { brushes, type Brush } from './brushes';
import styles from './Toolbar.module.css';

export function DrawToolbar({
  paint,
  brush,
  size,
  canUndo,
  onPaint,
  onBrush,
  onSize,
  onUndo,
  onClear,
}: {
  paint: string;
  brush: Brush;
  size: number;
  canUndo: boolean;
  onPaint: (value: string) => void;
  onBrush: (value: Brush) => void;
  onSize: (value: number) => void;
  onUndo: () => void;
  onClear: () => void;
}) {
  return (
    <>
      <div className={styles.tools} role="group" aria-label="画布工具">
        <div className={styles.brushes} role="group" aria-label="笔型">
          {brushes.map(({ id, name }) => (
            <Button
              variant="secondary"
              key={id}
              aria-pressed={brush === id}
              onClick={() => onBrush(id)}
            >
              <BrushSample brush={id} />
              {name}
            </Button>
          ))}
          <Button
            variant="secondary"
            aria-pressed={brush === 'eraser'}
            onClick={() => onBrush('eraser')}
          >
            <Eraser size={19} aria-hidden="true" />
            橡皮擦
          </Button>
        </div>
        <DrawPaintPicker paint={paint} onPaint={onPaint} />
        <div className={styles.width}>
          <Slider label="笔触粗细" min={2} max={20} value={size} onValueChange={onSize} />
        </div>
      </div>
      <div className={styles.edits} role="group" aria-label="画布编辑">
        <Button
          variant="secondary"
          aria-label="撤销"
          title="撤销"
          disabled={!canUndo}
          onClick={onUndo}
        >
          <Undo2 size={18} aria-hidden="true" />
        </Button>
        <Button variant="secondary" aria-label="清空画布" title="清空画布" onClick={onClear}>
          <Trash2 size={17} aria-hidden="true" />
        </Button>
      </div>
    </>
  );
}
