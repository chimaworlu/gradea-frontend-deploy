import {
  MARKETING_REVEAL_STAGGER_MS,
  MARKETING_REVEAL_VISIBLE_SHARE,
  MARKETING_TYPING_MS_PER_CHARACTER,
} from "../config";

/**
 * Shared rules for the marketing animations (Marketing dev notes, "Animation rules"): start when
 * about half visible, play once, fade, slide and grow only. Reduced motion shows the finished
 * state, checked in JS as well as CSS (design-system-rules section 7).
 */

export const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

/**
 * True once an element counts as "about half visible": half of it is on screen, or, for an
 * element taller than twice the screen, it fills at least half the screen.
 */
export function halfVisible(entry: {
  isIntersecting: boolean;
  intersectionRatio: number;
  intersectionRect: { height: number };
  rootBounds: { height: number } | null;
}): boolean {
  if (!entry.isIntersecting) return false;
  if (entry.intersectionRatio >= MARKETING_REVEAL_VISIBLE_SHARE) return true;
  const screen = entry.rootBounds?.height ?? 0;
  return screen > 0 && entry.intersectionRect.height >= screen * MARKETING_REVEAL_VISIBLE_SHARE;
}

/** How long to wait before the item at this place in its group starts, in ms. */
export function revealDelay(index: number): number {
  return Math.max(0, Math.floor(index)) * MARKETING_REVEAL_STAGGER_MS;
}

/** The text shown after this many ms of typing (about 30ms a character). */
export function typedText(text: string, elapsedMs: number): string {
  const characters = Array.from(text);
  const count = Math.floor(Math.max(0, elapsedMs) / MARKETING_TYPING_MS_PER_CHARACTER);
  return characters.slice(0, count).join("");
}

const THRESHOLDS = Array.from({ length: 21 }, (_, step) => step / 20);

/** Calls back once the element is about half visible, then stops watching. */
export function onceHalfVisible(element: Element, callback: () => void): () => void {
  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some(halfVisible)) {
        observer.disconnect();
        callback();
      }
    },
    // Checked every 5% so a tall element is caught once it fills half the screen.
    { threshold: THRESHOLDS },
  );
  observer.observe(element);
  return () => observer.disconnect();
}
