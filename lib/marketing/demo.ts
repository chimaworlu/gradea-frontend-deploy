import {
  HOME_DEMO_BEAT_MS,
  HOME_DEMO_COUNT_MS,
  HOME_DEMO_FIX_PRESS_MS,
  MARKETING_TYPING_MS_PER_CHARACTER,
} from "../config";
import { getContent } from "../content";

/**
 * The G1 homepage demo ("Watch a CV get graded, then fixed", G1 notes "Demo"), as plain data: what
 * each of the six beats shows, and how the demo moves between them. The component draws a frame
 * and GSAP only times the moves, so the order and the rules are tested here.
 */

/** The two demos, named as the hero's two modes: the hero mode picks the demo. */
export type DemoKind = "general" | "jobSpecific";
export const DEMO_KINDS: readonly DemoKind[] = ["general", "jobSpecific"];

export type DemoBeat = 1 | 2 | 3 | 4 | 5 | 6;
export const DEMO_BEATS: readonly DemoBeat[] = [1, 2, 3, 4, 5, 6];
export const LAST_BEAT: DemoBeat = 6;

/** Colour of the ring: none before the score is in, then amber (flagged) or green (strong). */
export type DemoTone = "none" | "flagged" | "strong";

/** How a line on the sample CV is drawn in a beat. */
export type DemoLineState = "plain" | "flagged" | "selected" | "pulse" | "struck" | "approved";

/** A Job-specific requirement chip: found in the job (beat 1), then matched or missing. */
export type DemoChipState = "found" | "matched" | "missing" | "missingSelected";

/** The card under the score: the status steps, then the flagged line, its fix, the draft, done. */
export type DemoCard = "steps" | "flag" | "fix" | "draft" | "approved";

export type DemoFrame = {
  beat: DemoBeat;
  /** The page on the left: the job description (Job-specific beat 1) or the sample CV. */
  page: "job" | "cv";
  /** The scan line crosses the page (beats 1 and 2). */
  scanning: boolean;
  score: number;
  tone: DemoTone;
  status: string;
  detail: string;
  /** General only: the four categories, "-" until scored. */
  bars: { name: string; value: number; flagged: boolean }[];
  barsScored: boolean;
  /** Job-specific only. */
  chipsTitle: string;
  chips: { name: string; state: DemoChipState }[];
  /** Steps finished, and the step running (0 when the steps are not shown). */
  stepsDone: number;
  stepRunning: number;
  lines: { text: string; state: DemoLineState }[];
  card: DemoCard;
  /** The picture's cursor, aimed at Fix this line (beat 4) or Keep (beat 5). */
  cursor: "none" | "fix" | "keep";
  /** "Try it with your CV" and Replay. */
  cta: boolean;
};

const content = () => getContent("marketing/home").demo;

function toTone(value: string): DemoTone {
  if (value === "flagged" || value === "strong") return value;
  throw new Error(`Unknown demo tone "${value}" in content/marketing/home.json`);
}

function lineState(beat: DemoBeat, selected: boolean): DemoLineState {
  if (!selected) return "flagged";
  if (beat === 3) return "selected";
  if (beat === 4) return "pulse";
  if (beat === 5) return "struck";
  return "approved";
}

const CARDS: Record<DemoBeat, DemoCard> = {
  1: "steps",
  2: "steps",
  3: "flag",
  4: "fix",
  5: "draft",
  6: "approved",
};

/** What the demo shows at a beat, before any count or typing moves it. */
export function demoFrame(kind: DemoKind, beat: DemoBeat): DemoFrame {
  const all = content();
  const demo = all[kind];
  const scored = beat >= 2;
  const fixed = beat === LAST_BEAT;
  const result = fixed ? demo.after : demo.before;

  const lines = all.cv.lines.map((text, index): DemoFrame["lines"][number] => {
    const selected = index === demo.selectedLine;
    if (beat < 3 || !demo.flaggedLines.includes(index)) return { text, state: "plain" };
    const state = lineState(beat, selected);
    return { text: state === "approved" ? demo.rewrite : text, state };
  });

  const bars =
    kind === "general"
      ? all.general.bars.map((bar) => ({
          name: bar.name,
          value: !scored ? 0 : fixed ? bar.after : bar.before,
          flagged: scored && !fixed && bar.flagged,
        }))
      : [];

  const chips =
    kind === "jobSpecific"
      ? all.jobSpecific.requirements.map((chip) => {
          let state: DemoChipState = "found";
          if (scored) state = chip.matched || (fixed && chip.fixed) ? "matched" : "missing";
          if (state === "missing" && chip.fixed && beat >= 3) state = "missingSelected";
          return { name: chip.name, state };
        })
      : [];

  return {
    beat,
    page: kind === "jobSpecific" && beat === 1 ? "job" : "cv",
    scanning: beat <= 2,
    score: scored ? result.score : 0,
    tone: scored ? toTone(result.tone) : "none",
    status: scored ? result.status : demo.reading.status,
    detail: scored ? result.detail : demo.reading.detail,
    bars,
    barsScored: scored,
    chipsTitle:
      beat === 1 ? all.jobSpecific.requirementsFound : all.jobSpecific.requirementsMatched,
    chips,
    stepsDone: beat === 1 ? 0 : beat === 2 ? 2 : 0,
    stepRunning: beat === 1 ? 1 : beat === 2 ? 3 : 0,
    lines,
    card: CARDS[beat],
    cursor: beat === 4 ? "fix" : beat === 5 ? "keep" : "none",
    cta: fixed,
  };
}

/** The numbers that move between beats: the score, the bars, the typed rewrite, a pressed button. */
export type DemoLive = {
  score: number;
  bars: number[];
  typed: number;
  pressed: "fix" | "keep" | undefined;
};

export function liveAt(frame: DemoFrame): DemoLive {
  return {
    score: frame.score,
    bars: frame.bars.map((bar) => bar.value),
    typed: 0,
    pressed: undefined,
  };
}

/**
 * waiting: on beat 1 until the card is about half visible; playing: the beats are running;
 * done: it stays on beat 6 until Replay or a tab change.
 */
export type DemoStatus = "waiting" | "playing" | "done";

export type DemoState = {
  kind: DemoKind;
  beat: DemoBeat;
  status: DemoStatus;
  /** Counts restarts, so a new run replaces the one before. */
  run: number;
  live: DemoLive;
};

export type DemoAction =
  /** The hero switched mode: the demo follows it and waits to be half visible. */
  | { type: "heroMode"; kind: DemoKind }
  /** A demo tab was chosen: that demo plays from beat 1. The hero does not change. */
  | { type: "tab"; kind: DemoKind }
  | { type: "replay" }
  | { type: "visible" }
  | { type: "beat"; beat: DemoBeat }
  | { type: "live"; live: Partial<DemoLive> }
  /** The run reached its end. */
  | { type: "done" }
  /** The animation cannot run (GSAP did not load): show the end at once. */
  | { type: "finish" };

export function initialDemoState(kind: DemoKind): DemoState {
  return { kind, beat: 1, status: "waiting", run: 0, live: liveAt(demoFrame(kind, 1)) };
}

function restart(state: DemoState, kind: DemoKind, status: DemoStatus): DemoState {
  return { kind, beat: 1, status, run: state.run + 1, live: liveAt(demoFrame(kind, 1)) };
}

export function demoReducer(state: DemoState, action: DemoAction): DemoState {
  switch (action.type) {
    case "heroMode":
      return action.kind === state.kind ? state : restart(state, action.kind, "waiting");
    case "tab":
      return action.kind === state.kind ? state : restart(state, action.kind, "playing");
    case "replay":
      return restart(state, state.kind, "playing");
    case "visible":
      return state.status === "waiting" ? { ...state, status: "playing" } : state;
    case "beat":
      return { ...state, beat: action.beat };
    case "live":
      return { ...state, live: { ...state.live, ...action.live } };
    case "done":
      return { ...state, status: "done" };
    case "finish":
      return {
        ...state,
        beat: LAST_BEAT,
        status: "done",
        live: liveAt(demoFrame(state.kind, LAST_BEAT)),
      };
  }
}

/**
 * What to draw. Reduced motion: no autoplay and no cursor, beat 6 of the selected demo, and no
 * Replay (G1 notes, "Demo").
 */
export function demoView(
  state: DemoState,
  reduced: boolean,
): { frame: DemoFrame; live: DemoLive; cursor: boolean; replay: boolean } {
  if (reduced) {
    const frame = demoFrame(state.kind, LAST_BEAT);
    return { frame, live: liveAt(frame), cursor: false, replay: false };
  }
  const frame = demoFrame(state.kind, state.beat);
  return { frame, live: state.live, cursor: frame.cursor !== "none", replay: frame.cta };
}

/** When each beat starts, in ms from the start of a run. */
export function demoSchedule(): { beat: DemoBeat; at: number }[] {
  let at = 0;
  return DEMO_BEATS.map((beat, index) => {
    const start = at;
    at += HOME_DEMO_BEAT_MS[index] ?? 0;
    return { beat, at: start };
  });
}

/** The rewrite's length in characters, and how long it takes to type at the shared speed. */
export function rewriteCharacters(kind: DemoKind): number {
  return Array.from(content()[kind].rewrite).length;
}

export function rewriteTypingMs(kind: DemoKind): number {
  return rewriteCharacters(kind) * MARKETING_TYPING_MS_PER_CHARACTER;
}

export { HOME_DEMO_COUNT_MS, HOME_DEMO_FIX_PRESS_MS };
