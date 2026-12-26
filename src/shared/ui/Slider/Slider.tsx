import { useId, useRef, type CSSProperties } from 'react';
import styles from './Slider.module.css';
interface SliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  disabled?: boolean;
  valueText?: string;
  appearance?: 'default' | 'hue';
  onValueChange: (value: number) => void;
  onValueCommit?: (value: number) => void;
}
export function Slider({
  label,
  value,
  min,
  max,
  step = 1,
  disabled = false,
  valueText = String(value),
  appearance = 'default',
  onValueChange,
  onValueCommit,
}: SliderProps) {
  const id = useId();
  const pointer = useRef<number | null>(null);
  const progress = Math.max(0, Math.min(100, ((value - min) / (max - min)) * 100));
  return (
    <div className={styles.root} data-disabled={disabled} data-appearance={appearance}>
      <div className={styles.heading}>
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} aria-hidden="true">
          {valueText}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className={styles.input}
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        aria-valuetext={valueText}
        aria-keyshortcuts={onValueCommit ? 'Enter' : undefined}
        style={{ '--slider-progress': `${progress}%` } as CSSProperties}
        onPointerDown={(event) => {
          if (!onValueCommit || disabled || !event.isPrimary || event.button !== 0) return;
          pointer.current = event.pointerId;
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerCancel={(event) => {
          if (pointer.current === event.pointerId) pointer.current = null;
        }}
        onPointerUp={(event) => {
          if (pointer.current !== event.pointerId) return;
          pointer.current = null;
          if (!disabled) onValueCommit?.(event.currentTarget.valueAsNumber);
        }}
        onKeyDown={(event) => {
          if (!onValueCommit || event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          if (!event.repeat && pointer.current === null)
            onValueCommit(event.currentTarget.valueAsNumber);
        }}
        onChange={(event) => {
          const next = event.currentTarget.valueAsNumber;
          if (Number.isFinite(next)) onValueChange(next);
        }}
      />
    </div>
  );
}
