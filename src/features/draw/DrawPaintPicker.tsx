import { useState } from 'react';
import { colorFromHsv, colorToHsv } from '@/shared/lib/color';
import { ScrollArea } from '@/shared/ui/ScrollArea';
import { Button } from '@/shared/ui/Button';
import { Popover } from '@/shared/ui/Popover';
import { ColorField } from '@/shared/ui/ColorField';
import styles from './Draw.module.css';

export const defaultDrawPaint = '#202124';

const paints = [
  { value: defaultDrawPaint, label: '墨黑' },
  { value: '#ffffff', label: '白色' },
  { value: '#80868b', label: '灰色' },
  { value: '#d93025', label: '朱红' },
  { value: '#f4511e', label: '橙色' },
  { value: '#e8a000', label: '金黄' },
  { value: '#ffff00', label: '亮黄' },
  { value: '#188038', label: '草绿' },
  { value: '#7cb342', label: '浅绿' },
  { value: '#00897b', label: '青绿' },
  { value: '#00cddd', label: '亮青' },
  { value: '#1967d2', label: '海蓝' },
  { value: '#5cbbf6', label: '天蓝' },
  { value: '#9334e6', label: '紫色' },
  { value: '#e91e63', label: '桃红' },
  { value: '#f48fb1', label: '粉色' },
  { value: '#795548', label: '棕色' },
  { value: '#dfb48c', label: '米色' },
];

const quickPaints = ['墨黑', '朱红', '金黄', '草绿', '海蓝'].map((name) =>
  paints.find(({ label }) => label === name)!,
);

function parsePaint(text: string) {
  const hex = text.trim().replace(/^#/, '');
  return /^[\da-f]{6}$/i.test(hex) ? `#${hex.toLowerCase()}` : null;
}

export function DrawPaintPicker({
  paint,
  onPaint,
}: {
  paint: string;
  onPaint: (paint: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(paint);
  const [hsv, setHsv] = useState(() => colorToHsv(paint));
  const [invalid, setInvalid] = useState(false);
  const preview = parsePaint(draft);
  const current = paints.find(({ value }) => value === paint)?.label ?? paint.toUpperCase();

  function update(text: string) {
    setDraft(text);
    setInvalid(false);
    const color = parsePaint(text);
    if (color) setHsv(colorToHsv(color));
  }

  return (
    <div className={styles.colorControls} role="group" aria-label="画笔颜色">
      {quickPaints.map(({ value, label }) => (
        <Button
          key={value}
          variant="secondary"
          aria-label={label}
          title={label}
          aria-pressed={paint === value}
          onClick={() => onPaint(value)}
        >
          <span
            aria-hidden="true"
            className={styles.paintSwatch}
            style={{ backgroundColor: value }}
          />
        </Button>
      ))}
      <Popover
        label="自定义颜色"
        open={open}
        onOpenChange={(next) => {
          if (next) update(paint);
          setOpen(next);
        }}
        side="bottom"
        trigger={
          <Button
            variant="secondary"
            aria-label="自定义颜色"
            aria-description={`当前颜色 ${current}`}
            title={`自定义颜色 · ${current}`}
          >
            <span className={styles.wheel} aria-hidden="true">
              <span className={styles.paintSwatch} style={{ backgroundColor: paint }} />
            </span>
          </Button>
        }
      >
        <form
          className={styles.customPaint}
          onSubmit={(event) => {
            event.preventDefault();
            if (!preview) {
              setInvalid(true);
              return;
            }
            onPaint(preview);
            setOpen(false);
          }}
        >
          <ScrollArea label="调色板" gutter="reserved">
            <div className={styles.colorFields}>
              <ColorField
                value={hsv}
                onChange={(value) => {
                  setHsv(value);
                  setDraft(colorFromHsv(value).toLowerCase());
                  setInvalid(false);
                }}
              />
              <div role="group" aria-label="常用颜色" className={styles.paintGrid}>
                {paints.map(({ value, label }) => (
                  <Button
                    key={value}
                    variant="secondary"
                    aria-label={label}
                    title={label}
                    aria-pressed={preview === value}
                    onClick={() => update(value)}
                  >
                    <span
                      aria-hidden="true"
                      className={styles.paintSwatch}
                      style={{ backgroundColor: value }}
                    />
                  </Button>
                ))}
              </div>
            </div>
          </ScrollArea>
          <div className={styles.paintInput}>
            <span
              className={styles.paintSwatch}
              style={{ backgroundColor: preview ?? paint }}
              aria-hidden="true"
            />
            <input
              aria-label="十六进制颜色"
              value={draft}
              spellCheck={false}
              autoComplete="off"
              autoCapitalize="off"
              aria-invalid={invalid}
              onChange={(event) => update(event.target.value)}
            />
            <Button type="submit">应用颜色</Button>
            {invalid && <p role="alert">请输入 6 位十六进制颜色，例如 #4F8AC9。</p>}
          </div>
        </form>
      </Popover>
    </div>
  );
}
