import { useState, type CSSProperties } from 'react';
import { Button } from '@/shared/ui/Button';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { ColorField } from '@/shared/ui/ColorField';
import {
  colorFromHsv,
  colorToHsv,
  normalizeTodoColor,
  todoColorStyle,
  type Hsv,
} from './todo-color';
import styles from './TodoColorPicker.module.css';

const presets = [
  { label: '浅绿', hex: '#CDE4D8' },
  { label: '浅黄', hex: '#FFF0C2' },
  { label: '浅粉', hex: '#FFE5E5' },
  { label: '浅紫', hex: '#E6DFFF' },
  { label: '浅蓝', hex: '#DCECFF' },
];
const defaultHsv = colorToHsv('#CDE4D8');
export function TodoColorPicker({
  value,
  onApply,
  popup = false,
}: {
  value: string | undefined;
  onApply: (value: string) => void;
  popup?: boolean;
}) {
  const initial = normalizeTodoColor(value);
  const [text, setText] = useState(initial ?? '');
  const [hsv, setHsv] = useState(() => (initial ? colorToHsv(initial) : defaultHsv));
  const color = /^#[\da-f]{6}$/i.test(text.trim()) ? text.trim().toUpperCase() : undefined;
  const invalid = text !== '' && !color;

  function updateHsv(next: Hsv) {
    setHsv(next);
    setText(colorFromHsv(next));
  }

  const fields = (
    <div className={styles.fields}>
      <div className={styles.presets} role="group" aria-label="预设颜色">
        {presets.map(({ label, hex }) => (
          <Button
            key={hex}
            className={styles.preset}
            variant="secondary"
            style={{ '--swatch': hex } as CSSProperties}
            aria-label={label}
            aria-pressed={color === hex}
            onClick={() => {
              setText(hex);
              setHsv(colorToHsv(hex));
            }}
          />
        ))}
      </div>
      <ColorField value={hsv} onChange={updateHsv} />
      <div className={styles.inputRow}>
        <span className={styles.sample} style={todoColorStyle(color)} aria-hidden="true">
          Aa
        </span>
        <input
          className={styles.hex}
          aria-label="HEX 颜色"
          aria-invalid={invalid}
          placeholder="#RRGGBB"
          maxLength={7}
          spellCheck={false}
          autoComplete="off"
          value={text}
          onChange={(event) => {
            const next = event.target.value;
            setText(next);
            if (/^#[\da-f]{6}$/i.test(next)) setHsv(colorToHsv(next));
          }}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
              event.preventDefault();
              if (!invalid) onApply(color ?? 'transparent');
            }
          }}
        />
      </div>
      {invalid && (
        <p className={styles.error} role="alert">
          请输入 # 加六位十六进制颜色
        </p>
      )}
    </div>
  );

  return (
    <div className={styles.picker} data-popup={popup || undefined}>
      {popup ? (
        <ScrollArea
          gutter="reserved"
          className={styles.scroll ?? ''}
          persistentScrollbar
          label="描述底色滚动区"
        >
          {fields}
        </ScrollArea>
      ) : (
        fields
      )}
      <div className={styles.actions}>
        <Button
          variant="secondary"
          onClick={() => {
            setText('');
            setHsv(defaultHsv);
          }}
        >
          恢复默认
        </Button>
        <Button disabled={invalid} onClick={() => onApply(color ?? 'transparent')}>
          应用
        </Button>
      </div>
    </div>
  );
}
