import type { ApiResult } from "../api/client";
import { fillPlaceholders, getContent } from "../content";

// The PRO fair-use pause (Build Plan Phase 4, PRD FR-29, D2). After too many scans or AutoFix and
// Magic Write drafts in a rolling 24 hours, new scans, Re-score, AutoFix and Magic Write answer
// 429 fair_use_paused until pause_until. Reading results, approve, reject and Undo still work.
// The banner shows only the time it ends, in the person's own time, with no numbers.

/** True while the pause is still running. */
export function pauseActive(pauseUntil: string | null | undefined, now: number): boolean {
  if (pauseUntil === null || pauseUntil === undefined) return false;
  const ends = Date.parse(pauseUntil);
  return Number.isFinite(ends) && ends > now;
}

/** How long until the pause ends, for the timer that takes the banner away. */
export function pauseLeftMs(pauseUntil: string, now: number): number {
  return Math.max(0, Date.parse(pauseUntil) - now);
}

/** "3:00 pm", in the person's own time zone (a zone may be given, for tests). */
export function pauseTimeLabel(pauseUntil: string, timeZone?: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    ...(timeZone === undefined ? {} : { timeZone }),
  }).format(new Date(pauseUntil));
}

/** "You've done a lot today. You can keep going again after 3:00 pm." */
export function pauseBody(pauseUntil: string, timeZone?: string): string {
  return fillPlaceholders(getContent("app/fair-use").banner.body, {
    time: pauseTimeLabel(pauseUntil, timeZone),
  });
}

/** The end of the pause when a request was refused for it, else undefined. */
export function pausedUntil(result: ApiResult<unknown>): string | undefined {
  return result.kind === "error" && result.code === "fair_use_paused"
    ? result.pauseUntil
    : undefined;
}

/**
 * Calls onEnd once the pause is over, so the banner goes and the buttons come back without a
 * reload. Returns the function that clears the timer (on unmount, or when the end moves).
 */
export function whenPauseEnds(pauseUntil: string, onEnd: () => void, now: number): () => void {
  const timer = setTimeout(onEnd, pauseLeftMs(pauseUntil, now));
  return () => clearTimeout(timer);
}

/** The banner and the paused buttons are for PRO only: Free is never paused (PRD FR-29). */
export function pauseShown(plan: "pro" | "free" | "none", until: string | undefined): boolean {
  return plan === "pro" && until !== undefined;
}
