import { getContent } from "../content";

/**
 * The G1 "What Gradea checks" section (G1 notes, "What Gradea checks"), as plain data: which card
 * is open, what the preview shows, and how a switch plays. The first card is open on load; once
 * the section starts, each open card's bar fills and the next opens by itself, looping. A click
 * opens a card at once and restarts the bar from there. Reduced motion: click only. The order is
 * tested here; GSAP only times the preview switch.
 */

const categories = getContent("marketing/home").checks.categories;

export type ChecksCategory = (typeof categories)[number];
export const CHECKS_COUNT = categories.length;

/** The card at this place (wrapping round), so the loop never runs off the end. */
export function checksCategory(index: number): ChecksCategory {
  const category = categories[wrap(index)];
  if (category === undefined) throw new Error("No check categories in the content.");
  return category;
}

/** Steps in a preview's reveal: each line, then the flag and its tag, then the note. */
export function revealSteps(index: number): number {
  return checksCategory(index).lines.length + 2;
}

/** leaving: the old preview fades out. entering: the new one plays in. settled: all in. */
export type ChecksPhase = "leaving" | "entering" | "settled";

export interface ChecksState {
  /** Started (the section was half visible or a card was clicked): bars fill, cards advance. */
  running: boolean;
  open: number;
  /** The card the preview shows (the open one, once the switch has faded the old one out). */
  shown: number;
  phase: ChecksPhase;
  /** The preview's score as it counts up. */
  count: number;
  /** How many of the reveal steps are in. */
  step: number;
  /** Goes up whenever a preview switch should play, and says whether to fade the old one out. */
  reveal: number;
  leave: boolean;
  /** Goes up whenever the open card's bar starts again. */
  bar: number;
}

export type ChecksAction =
  | { type: "start" }
  | { type: "open"; index: number; reduced: boolean }
  | { type: "advance" }
  | { type: "leave" }
  | { type: "show" }
  | { type: "count"; value: number }
  | { type: "step"; value: number }
  | { type: "settle" };

/** On load: the first card open, its preview drawn in full (so no JavaScript still shows it). */
export const CHECKS_INITIAL: ChecksState = {
  running: false,
  open: 0,
  shown: 0,
  phase: "settled",
  count: checksCategory(0).score,
  step: revealSteps(0),
  reveal: 0,
  leave: false,
  bar: 0,
};

function settled(state: ChecksState, index: number): ChecksState {
  return {
    ...state,
    open: index,
    shown: index,
    phase: "settled",
    count: checksCategory(index).score,
    step: revealSteps(index),
  };
}

/** A card index wrapped round to 0 to 3, so the loop goes from the last card back to the first. */
function wrap(index: number): number {
  return ((index % CHECKS_COUNT) + CHECKS_COUNT) % CHECKS_COUNT;
}

/** Opens a card and plays its preview in; the old one fades out first when one is showing. */
function switchTo(state: ChecksState, target: number): ChecksState {
  const index = wrap(target);
  return {
    ...state,
    running: true,
    open: index,
    reveal: state.reveal + 1,
    leave: state.running && state.shown !== index,
    bar: state.bar + 1,
  };
}

export function checksReducer(state: ChecksState, action: ChecksAction): ChecksState {
  switch (action.type) {
    case "start":
      // The first card's preview plays in, with nothing to fade out.
      return state.running ? state : { ...switchTo(state, state.open), leave: false };
    case "open": {
      const index = wrap(action.index);
      // Reduced motion: no switch to play, no bar, no auto-advance; it opens at once.
      if (action.reduced) return settled(state, index);
      // The open card again: its bar restarts from there; its preview stays.
      if (index === state.open && state.running) return { ...state, bar: state.bar + 1 };
      return switchTo(state, index);
    }
    case "advance":
      return state.running ? switchTo(state, state.open + 1) : state;
    case "leave":
      return { ...state, phase: "leaving" };
    case "show":
      return { ...state, shown: state.open, phase: "entering", count: 0, step: 0 };
    case "count": {
      const score = checksCategory(state.shown).score;
      return { ...state, count: Math.min(score, Math.max(0, Math.round(action.value))) };
    }
    case "step":
      return { ...state, step: Math.min(revealSteps(state.shown), Math.max(0, action.value)) };
    case "settle":
      return settled(state, state.open);
  }
}

/** What the preview draws: with reduced motion always the open card, in full. */
export function checksView(
  state: ChecksState,
  reduced: boolean,
): { shown: number; phase: ChecksPhase; count: number; step: number } {
  if (reduced) {
    const full = settled(state, state.open);
    return { shown: full.shown, phase: full.phase, count: full.count, step: full.step };
  }
  return { shown: state.shown, phase: state.phase, count: state.count, step: state.step };
}

/** What one reveal step shows for a card with this many lines. */
export function previewParts(step: number, lines: number) {
  return {
    lineShown: (index: number) => step > index,
    flagShown: step > lines,
    noteShown: step > lines + 1,
  };
}
