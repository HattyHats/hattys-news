import { useLayoutEffect, useRef, type RefObject } from 'react';

const dialogs: HTMLElement[] = [];
let originalOverflow = '';

const focusable = 'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]';

// Shared by the reader surfaces so closing a nested surface won't unlock the
// page while its parent is still open. Keep touch scrolling enabled inside it.
export function useReaderDialog<T extends HTMLElement>(
  ref: RefObject<T | null>,
  open: boolean,
  onClose: () => void,
  covered = false,
) {
  const latest = useRef({ onClose, covered });
  latest.current = { onClose, covered };
  useLayoutEffect(() => {
    const element = ref.current;
    if (!open || !element) return;

    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    if (!dialogs.length) {
      originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    dialogs.push(element);
    const initial = () => element.querySelector<HTMLElement>('[data-reader-dialog-focus]') || element;
    initial().focus({ preventScroll: true });

    const isTop = () => dialogs[dialogs.length - 1] === element && !latest.current.covered;
    const onKey = (event: KeyboardEvent) => {
      if (!isTop() || event.defaultPrevented || event.metaKey || event.ctrlKey || event.altKey) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        latest.current.onClose();
      } else if (event.key === 'Tab') {
        const stops = Array.from(element.querySelectorAll<HTMLElement>(focusable)).filter(
          item => item.tabIndex >= 0 && item.getClientRects().length && getComputedStyle(item).visibility !== 'hidden',
        );
        const index = stops.indexOf(document.activeElement as HTMLElement);
        if (index < 0 || (event.shiftKey ? index === 0 : index === stops.length - 1)) {
          event.preventDefault();
          (stops[event.shiftKey ? stops.length - 1 : 0] || element).focus();
        }
      }
    };
    const keepFocus = (event: FocusEvent) => {
      if (isTop() && event.target instanceof Node && !element.contains(event.target)) {
        initial().focus({ preventScroll: true });
      }
    };
    document.addEventListener('keydown', onKey, true);
    document.addEventListener('focusin', keepFocus);

    return () => {
      const wasTop = dialogs.at(-1) === element;
      const index = dialogs.indexOf(element);
      if (index >= 0) dialogs.splice(index, 1);
      document.removeEventListener('keydown', onKey, true);
      document.removeEventListener('focusin', keepFocus);
      if (!dialogs.length) document.body.style.overflow = originalOverflow;
      if (wasTop) queueMicrotask(() => {
        const top = dialogs.at(-1);
        if (top && top.contains(document.activeElement)) return;
        if (opener?.isConnected && opener.getClientRects().length && (!top || top.contains(opener))) {
          opener.focus({ preventScroll: true });
        } else if (top) {
          (top.querySelector<HTMLElement>('[data-reader-dialog-focus]') || top).focus({ preventScroll: true });
        }
      });
    };
  }, [open, ref]);
}
