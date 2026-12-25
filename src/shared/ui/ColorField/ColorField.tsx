import type { CSSProperties, PointerEvent } from 'react';
import type { Hsv } from '@/shared/lib/color';
import { Slider } from '@/shared/ui/Slider';
import styles from './ColorField.module.css';
const clamp = (value: number) => Math.min(1, Math.max(0, value));
const movement: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowDown: [0, -1],
  ArrowUp: [0, 1],
};

export function ColorField({
  value: hsv,
  onChange: updateHsv,
}: {
  value: Hsv;
  onChange: (value: Hsv) => void;
}) {
  function point(event: PointerEvent<HTMLButtonElement>) {
    const bounds = event.currentTarget.getBoundingClientRect();
    updateHsv({
      ...hsv,
      saturation: clamp((event.clientX - bounds.left) / bounds.width),
      brightness: clamp(1 - (event.clientY - bounds.top) / bounds.height),
    });
  }

  return (
    <>
      <button
        type="button"
        className={styles.plane}
        style={{ '--hue': hsv.hue } as CSSProperties}
        aria-label={`饱和度 ${Math.round(hsv.saturation * 100)}%，明度 ${Math.round(hsv.brightness * 100)}%。使用方向键调整`}
        onPointerDown={(event) => {
          if (!event.isPrimary || event.button !== 0) return;
          event.currentTarget.setPointerCapture(event.pointerId);
          point(event);
        }}
        onPointerMove={(event) => {
          if (event.currentTarget.hasPointerCapture(event.pointerId)) point(event);
        }}
        onKeyDown={(event) => {
          const delta = movement[event.key];
          if (!delta) return;
          event.preventDefault();
          const step = event.shiftKey ? 0.1 : 0.02;
          updateHsv({
            ...hsv,
            saturation: clamp(hsv.saturation + delta[0] * step),
            brightness: clamp(hsv.brightness + delta[1] * step),
          });
        }}
      >
        <span
          className={styles.marker}
          aria-hidden="true"
          style={{ left: `${hsv.saturation * 100}%`, top: `${(1 - hsv.brightness) * 100}%` }}
        />
      </button>
      <Slider
        appearance="hue"
        label="色相"
        min={0}
        max={359}
        value={hsv.hue}
        valueText={`${hsv.hue}°`}
        onValueChange={(hue) =>
          updateHsv({
            ...hsv,
            hue,
            saturation: hsv.saturation || 0.75,
            brightness: hsv.brightness || 0.8,
          })
        }
      />
    </>
  );
}
