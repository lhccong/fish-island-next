import * as Primitive from '@radix-ui/react-select';
import { useEffect, useRef, type ReactNode } from 'react';
import { Check, ChevronDown, ChevronUp } from 'lucide-react';
import styles from './Select.module.css';

interface SelectProps {
  label: string;
  value: string;
  options: readonly { value: string; label: string; icon?: ReactNode; disabled?: boolean }[];
  disabled?: boolean;
  className?: string;
  appearance?: 'default' | 'pixel';
  placeholder?: string;
  onValueChange: (value: string) => void;
  pagination?: ReactNode;
  triggerIcon?: ReactNode;
}

export function Select({
  label,
  value,
  options,
  disabled = false,
  className = '',
  appearance = 'default',
  placeholder = '请选择',
  onValueChange,
  pagination,
  triggerIcon,
}: SelectProps) {
  const selected = options.find((option) => option.value === value);
  const trigger = useRef<HTMLButtonElement>(null);
  const focusAfterPending = useRef(false);
  useEffect(() => {
    if (!disabled && focusAfterPending.current) {
      focusAfterPending.current = false;
      trigger.current?.focus();
    }
  }, [disabled]);
  return (
    <Primitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <Primitive.Trigger
        ref={trigger}
        className={`${styles.trigger} ${appearance === 'pixel' ? styles.pixel : ''} ${className}`}
        aria-label={label}
        data-icon-only={!!triggerIcon}
        title={
          triggerIcon || selected?.icon ? `${label}：${selected?.label ?? placeholder}` : undefined
        }
      >
        {triggerIcon ? (
          <span className={styles.hiddenValue}>
            <Primitive.Value placeholder={placeholder}>
              {selected?.label ?? placeholder}
            </Primitive.Value>
          </span>
        ) : (
          <Primitive.Value placeholder={placeholder}>
            {selected?.icon ? (
              <span className={styles.choice}>
                {selected.icon}
                <span data-selected-label>{selected.label}</span>
              </span>
            ) : (
              (selected?.label ?? placeholder)
            )}
          </Primitive.Value>
        )}
        <Primitive.Icon className={styles.icon}>
          {triggerIcon ?? <ChevronDown size={16} aria-hidden="true" />}
        </Primitive.Icon>
      </Primitive.Trigger>
      <Primitive.Portal>
        <Primitive.Content
          className={`${styles.content} ${appearance === 'pixel' ? styles.pixel : ''} ${className}`}
          position="popper"
          sideOffset={6}
          collisionPadding={8}
          aria-label={label}
          onCloseAutoFocus={(event) => {
            // Async selection can disable the trigger before Radix restores focus.
            if (trigger.current?.disabled) {
              event.preventDefault();
              focusAfterPending.current = true;
            }
          }}
        >
          <Primitive.ScrollUpButton className={styles.scroll}>
            <ChevronUp size={16} aria-hidden="true" />
          </Primitive.ScrollUpButton>
          <Primitive.Viewport className={styles.viewport} data-scroll-viewport>
            {options.map((option) => (
              <Primitive.Item
                className={styles.option}
                value={option.value}
                key={option.value}
                disabled={option.disabled}
              >
                {option.icon}
                <Primitive.ItemText>{option.label}</Primitive.ItemText>
                <Primitive.ItemIndicator className={styles.indicator}>
                  <Check size={16} aria-hidden="true" />
                </Primitive.ItemIndicator>
              </Primitive.Item>
            ))}
            {pagination}
          </Primitive.Viewport>
          <Primitive.ScrollDownButton className={styles.scroll}>
            <ChevronDown size={16} aria-hidden="true" />
          </Primitive.ScrollDownButton>
        </Primitive.Content>
      </Primitive.Portal>
    </Primitive.Root>
  );
}
