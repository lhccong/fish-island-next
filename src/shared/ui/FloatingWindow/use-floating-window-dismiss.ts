import { useEffect, useEffectEvent, type RefObject } from 'react';

const interactiveOutside = [
  'a[href], button, input, textarea, select, label, summary, iframe',
  '[contenteditable], [draggable="true"]',
  '[role="button"], [role="link"], [role="tab"], [role="menuitem"], [role="option"]',
  '[role="dialog"], [role="menu"], [role="listbox"], dialog[open]',
  '[data-window-interaction]',
].join(', ');

export function useFloatingWindowDismiss(
  surface: RefObject<HTMLElement | null>,
  enabled: boolean,
  onDismiss: () => void,
) {
  const dismiss = useEffectEvent(onDismiss);
  useEffect(() => {
    if (!enabled) return;
    const owner = surface.current?.ownerDocument ?? document;
    const isOutside = (target: EventTarget | null) =>
      surface.current &&
      target instanceof Element &&
      !surface.current.contains(target) &&
      !target.closest(interactiveOutside);
    let startedOutside = false;
    const start = (event: PointerEvent) => {
      startedOutside = event.isPrimary && event.button === 0 && !!isOutside(event.target);
    };
    const click = (event: MouseEvent) => {
      const shouldDismiss = startedOutside && event.detail > 0 && isOutside(event.target);
      startedOutside = false;
      if (shouldDismiss) dismiss();
    };
    owner.addEventListener('pointerdown', start, true);
    owner.addEventListener('click', click, true);
    return () => {
      owner.removeEventListener('pointerdown', start, true);
      owner.removeEventListener('click', click, true);
    };
  }, [enabled, surface]);
}
