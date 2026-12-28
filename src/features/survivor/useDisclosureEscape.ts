import { useEffect, type RefObject } from 'react';

// Handle Escape inside an expanded section before the floating window's document listener.
export function useDisclosureEscape(
  open: boolean,
  trigger: RefObject<HTMLButtonElement | null>,
  setOpen: (open: boolean) => void,
) {
  useEffect(() => {
    if (!open) return;
    function escape(event: KeyboardEvent) {
      const button = trigger.current;
      if (
        event.key !== 'Escape' ||
        event.isComposing ||
        !button ||
        !(event.target instanceof Node) ||
        !button.closest('[data-disclosure]')?.contains(event.target)
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setOpen(false);
      button.focus();
    }
    window.addEventListener('keydown', escape, true);
    return () => window.removeEventListener('keydown', escape, true);
  }, [open, trigger, setOpen]);
}
