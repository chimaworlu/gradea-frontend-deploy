import {
  GENERAL_BAR_STAGGER_MS,
  GENERAL_COUNT_MS,
  GENERAL_FADE_MS,
  GENERAL_HIGHLIGHT_MS,
  GENERAL_LINE_GAP_MS,
  GENERAL_LOCKED_MS,
  GENERAL_POINTER_MS,
  GENERAL_PRESS_MS,
  GENERAL_REGION_HOLD_MS,
  GENERAL_ROW_STAGGER_MS,
  GENERAL_TRACK_MS,
} from "../config";
import { getContent } from "../content";
import { counted, progress, typingMs } from "./sequence";

/**
 * What each section of the General Analysis page (G2) shows at a point in its sequence, from the
 * G2 notes. Pure: the components draw a frame, the tests read one.
 */

const text = getContent("marketing/general-analysis");
const { sample, fixed, free, level } = text;

export type SampleCategory = (typeof sample.categories)[number];

/** The four bars, one after another, from this moment. */
function barsAt(ms: number, at: number): number[] {
  return sample.categories.map((category, index) =>
    counted(category.score, ms, at + index * GENERAL_BAR_STAGGER_MS),
  );
}
const BARS_MS = GENERAL_BAR_STAGGER_MS * (sample.categories.length - 1) + GENERAL_COUNT_MS;

/* ---- Hero card: the track draws, the ring fills, the status fades in, the bars grow ---- */

const HERO_STATUS_AT = GENERAL_TRACK_MS + GENERAL_COUNT_MS;
const HERO_BARS_AT = HERO_STATUS_AT + GENERAL_FADE_MS;
export const HERO_MS = HERO_BARS_AT + BARS_MS;

export function heroFrame(ms: number) {
  return {
    track: progress(ms, 0, GENERAL_TRACK_MS),
    score: counted(sample.score, ms, GENERAL_TRACK_MS),
    statusShown: ms >= HERO_STATUS_AT,
    bars: barsAt(ms, HERO_BARS_AT),
  };
}

/* ---- What your report shows: grade, then scores, then the lines, each lit in turn ---- */

export const REPORT_REGIONS = ["grade", "scores", "lines"] as const;
export type ReportRegion = (typeof REPORT_REGIONS)[number];

const SCORES_AT = GENERAL_COUNT_MS + GENERAL_REGION_HOLD_MS;
const LINES_AT = SCORES_AT + BARS_MS + GENERAL_REGION_HOLD_MS;

/** When each line starts typing, when its reason follows, and when the last one is done. */
function linesSchedule(lines: readonly string[], from: number) {
  let at = from;
  const times = lines.map((line) => {
    const typeAt = at;
    const reasonAt = typeAt + typingMs(line);
    at = reasonAt + GENERAL_LINE_GAP_MS;
    return { typeAt, reasonAt };
  });
  return { times, end: at };
}

/** The flagged lines are the Before lines of the next section: one sample CV, one wording. */
const reportLines = linesSchedule(
  fixed.examples.map((example) => example.before),
  LINES_AT + GENERAL_FADE_MS,
);
export const REPORT_MS = reportLines.end + GENERAL_REGION_HOLD_MS;

export function reportFrame(ms: number) {
  let lit: ReportRegion | undefined;
  if (ms < SCORES_AT) lit = "grade";
  else if (ms < LINES_AT) lit = "scores";
  else if (ms < REPORT_MS) lit = "lines";
  return {
    lit,
    score: counted(sample.score, ms, 0),
    bars: barsAt(ms, SCORES_AT),
    lines: reportLines.times.map(({ typeAt, reasonAt }) => ({
      typedMs: ms - typeAt,
      reasonShown: ms >= reasonAt,
    })),
  };
}

/* ---- From flagged to fixed: each row's name, Before, arrow, After, typing, note ---- */

const rowTimes = fixed.examples.map((example, index) => {
  const nameAt = index * GENERAL_ROW_STAGGER_MS;
  const beforeAt = nameAt + GENERAL_FADE_MS;
  const arrowAt = beforeAt + GENERAL_FADE_MS;
  const afterAt = arrowAt + GENERAL_FADE_MS;
  const typeAt = afterAt + GENERAL_FADE_MS;
  return { nameAt, beforeAt, arrowAt, afterAt, typeAt, noteAt: typeAt + typingMs(example.after) };
});
export const FIXED_MS = Math.max(...rowTimes.map((row) => row.noteAt)) + GENERAL_FADE_MS;

export function fixedFrame(ms: number) {
  return rowTimes.map((row) => ({
    nameShown: ms >= row.nameAt,
    beforeShown: ms >= row.beforeAt,
    arrowShown: ms >= row.arrowAt,
    afterShown: ms >= row.afterAt,
    typedMs: ms - row.typeAt,
    noteShown: ms >= row.noteAt,
  }));
}

/* ---- Scored for your level: a loop, so it has a state of its own ---- */

export type LevelScores = Record<"impact" | "brevity" | "leadership" | "ats", number>;
export const LEVEL_COUNT = level.levels.length;

export function levelAt(index: number) {
  const found = level.levels[((index % LEVEL_COUNT) + LEVEL_COUNT) % LEVEL_COUNT];
  if (found === undefined) throw new Error("No levels in the content.");
  return found;
}

export interface LevelState {
  index: number;
  /** The scores when this level was picked, and how far they have come to its own, 0 to 1. */
  from: LevelScores;
  share: number;
  /** Goes up with every pick, so the same level again restarts the timer. */
  run: number;
}

export type LevelAction =
  | { type: "pick"; index: number; instant: boolean }
  | { type: "next" }
  | { type: "count"; share: number };

export const LEVEL_INITIAL: LevelState = {
  index: 0,
  from: levelAt(0).scores,
  share: 1,
  run: 0,
};

/** The scores showing now: between the last level's and this one's. */
export function levelScores({ from, index, share }: LevelState): LevelScores {
  const to = levelAt(index).scores;
  const between = (key: keyof LevelScores) => Math.round(from[key] + (to[key] - from[key]) * share);
  return {
    impact: between("impact"),
    brevity: between("brevity"),
    leadership: between("leadership"),
    ats: between("ats"),
  };
}

export function levelReducer(state: LevelState, action: LevelAction): LevelState {
  if (action.type === "count") return { ...state, share: action.share };
  // After Executive it returns to Entry-Level.
  const index = (action.type === "next" ? state.index + 1 : action.index) % LEVEL_COUNT;
  const instant = action.type === "pick" && action.instant;
  return { index, from: levelScores(state), share: instant ? 1 : 0, run: state.run + 1 };
}

/* ---- What Free shows: scores, the open lines, AutoFix, then the pointer tries a locked one ---- */

/** The open category (the lowest) and the locked one the pointer clicks, by place in the list. */
export const FREE_OPEN = 0;
export const FREE_LOCKED = 1;
/** Where the pointer comes in from. */
const POINTER_FROM = 3;

const freeLines = linesSchedule(
  free.lines.map((line) => line.text),
  BARS_MS,
);
const HIGHLIGHT_AT = freeLines.end;
const POINTER_AT = HIGHLIGHT_AT + GENERAL_HIGHLIGHT_MS + GENERAL_FADE_MS;
const LOCKED_CLICK_AT = POINTER_AT + GENERAL_POINTER_MS;
const BACK_AT = LOCKED_CLICK_AT + GENERAL_LOCKED_MS;
const OPEN_CLICK_AT = BACK_AT + GENERAL_POINTER_MS;
export const FREE_MS = OPEN_CLICK_AT + GENERAL_PRESS_MS * 2;

/** When things happen, for the tests. */
export const FREE_TIMES = { HIGHLIGHT_AT, POINTER_AT, LOCKED_CLICK_AT, BACK_AT, OPEN_CLICK_AT };

export function freeFrame(ms: number) {
  const locked = ms >= LOCKED_CLICK_AT && ms < OPEN_CLICK_AT;
  const pressing = (at: number) => ms >= at && ms < at + GENERAL_PRESS_MS;
  let pointerRow = POINTER_FROM;
  if (ms >= POINTER_AT) pointerRow = FREE_LOCKED;
  if (ms >= BACK_AT) pointerRow = FREE_OPEN;
  return {
    scores: barsAt(ms, 0),
    lines: freeLines.times.map(({ typeAt, reasonAt }) => ({
      typedMs: ms - typeAt,
      reasonShown: ms >= reasonAt,
    })),
    highlight: ms >= HIGHLIGHT_AT && ms < HIGHLIGHT_AT + GENERAL_HIGHLIGHT_MS,
    open: locked ? FREE_LOCKED : FREE_OPEN,
    pointer: {
      shown: ms >= POINTER_AT && ms < FREE_MS,
      row: pointerRow,
      pressed: pressing(LOCKED_CLICK_AT) || pressing(OPEN_CLICK_AT),
    },
  };
}
