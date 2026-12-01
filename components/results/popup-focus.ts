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

/** The id of the "I don't know" note, so it can be scrolled into view when it appears. */
export const DONT_KNOW_NOTE_ID = "autofix-dont-know-note";

/**
 * After "I don't know" (C5): focus goes back where it was (without the browser scrolling to it),
 * then the note above the lines is scrolled into view only as far as needed. Focus never moves
 * to the note; the note's live region tells screen readers instead. Reduced motion jumps.
 */
export function showNoteKeepingFocus(
  note: { scrollIntoView: (options: ScrollIntoViewOptions) => void } | null,
  focusTarget: { focus: (options: FocusOptions) => void } | null,
  reducedMotion: boolean,
) {
  focusTarget?.focus({ preventScroll: true });
  note?.scrollIntoView({ block: "nearest", behavior: reducedMotion ? "auto" : "smooth" });
}
