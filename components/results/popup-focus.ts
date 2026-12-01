import type { KeyboardEvent } from "react";

// Shared by the results page popups (AutoFix, Changes made, Magic Write): what can take focus,
// and keeping Tab inside the open popup.

export const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]), select:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

/** Keeps Tab inside a popup: from the last control to the first, and back. */
export function keepFocusInside(event: KeyboardEvent<HTMLElement>, dialog: HTMLElement | null) {
  if (event.key !== "Tab" || dialog === null) return;
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (first === undefined || last === undefined) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}
