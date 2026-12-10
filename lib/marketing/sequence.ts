import { GENERAL_COUNT_MS, MARKETING_TYPING_MS_PER_CHARACTER } from "../config";

/**
 * Sequences as plain functions of time: a section works out what it shows from the ms since it
 * started, so its order is tested without a browser. GSAP only moves the clock (use-sequence.ts).
 * FINISHED is the end of every sequence, and what reduced motion and no JavaScript draw.
 */
export const FINISHED = Number.POSITIVE_INFINITY;

/** How far a move that starts at `at` has come, 0 to 1. It slows into place and never overshoots. */
export function progress(ms: number, at: number, lengthMs: number): number {
  const share = Math.min(1, Math.max(0, (ms - at) / lengthMs));
  return 1 - (1 - share) ** 3;
}

/** A score counting up from 0. */
export function counted(score: number, ms: number, at: number): number {
  return Math.round(score * progress(ms, at, GENERAL_COUNT_MS));
}

/** How long a text takes to type. */
export function typingMs(text: string): number {
  return Array.from(text).length * MARKETING_TYPING_MS_PER_CHARACTER;
}
