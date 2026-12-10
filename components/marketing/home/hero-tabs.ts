import type { CSSProperties } from "react";
import type { DemoKind } from "../../../lib/marketing/demo";

/** The hero's two modes (G1 "Hero"), the same two as the demo below, which follows it. */
export type HeroMode = DemoKind;

export const HERO_MODES: readonly HeroMode[] = ["general", "jobSpecific"];

/**
 * Left and right arrows move between the tabs of a switch and pick the one reached, as in every
 * tab list; Home and End go to the first and last.
 */
export function nextTab<T>(tabs: readonly T[], current: T, key: string): T | undefined {
  const at = tabs.indexOf(current);
  if (key === "ArrowRight") return tabs[(at + 1) % tabs.length];
  if (key === "ArrowLeft") return tabs[(at - 1 + tabs.length) % tabs.length];
  if (key === "Home") return tabs[0];
  if (key === "End") return tabs[tabs.length - 1];
  return undefined;
}

/** A place in the hero's entrance; the CSS turns it into a delay. */
export function entranceOrder(order: number): CSSProperties & Record<"--order", number> {
  return { "--order": order };
}
