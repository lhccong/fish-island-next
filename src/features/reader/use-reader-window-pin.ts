import { useLayoutEffect, useRef, useState } from 'react';
import { useFloatingWindowDismiss } from '@/shared/ui/FloatingWindow';

export function useReaderWindowPin(dismissible: boolean, hidden: boolean, onDismiss: () => void) {
  const [pinned, setPinned] = useState(false);
  const surface = useRef<HTMLElement>(null);
  const titleRef = useRef<HTMLButtonElement>(null);
  const wasHidden = useRef(hidden);
  useFloatingWindowDismiss(surface, dismissible && !hidden && !pinned, onDismiss);
  useLayoutEffect(() => {
    if (!hidden && wasHidden.current) titleRef.current?.focus({ preventScroll: true });
    wasHidden.current = hidden;
  }, [hidden]);
  return { pinned, setPinned, surface, titleRef };
}
