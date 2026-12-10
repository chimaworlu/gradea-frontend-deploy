import type { RefObject } from "react";
import { useScriptRuns } from "./use-script-runs";
import { useSequence } from "./use-sequence";

/**
 * Where a panel is. Until the page's script runs it is drawn finished and the CSS hides it, for
 * reduced motion and for no JavaScript. From then on it is drawn at its start, `ms` 0, until it
 * plays.
 *
 * `stage` is the React key of what plays. The change from finished to start then makes new elements
 * rather than changing the old ones, so no CSS transition runs backwards in view.
 */
export function panelStage(sequence: { ms: number; waiting: boolean }, scriptRuns: boolean) {
  if (!scriptRuns) return { ...sequence, stage: "page" };
  return { ms: sequence.waiting ? 0 : sequence.ms, waiting: false, stage: "live" };
}

/** useSequence for a How it works panel (G11): it only ever builds up, and never resets. */
export function usePanelSequence(target: RefObject<Element | null>, totalMs: number) {
  const { finish, ...sequence } = useSequence(target, totalMs);
  return { ...panelStage(sequence, useScriptRuns()), finish };
}
