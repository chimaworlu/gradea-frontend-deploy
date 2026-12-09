import { HOME_ATS_COUNT_MS, HOME_ATS_STAGE_MS } from "../config";
import { getContent } from "../content";

/**
 * The G1 ATS section ("See your CV the way an ATS reads it", G1 notes "ATS section"), as plain
 * data: what each of the four states shows and how the panel moves between them. The component
 * draws a state and GSAP only times the moves, so the order and the rules are tested here.
 */

const readout = getContent("marketing/home").ats.readout;

export type AtsStage = 1 | 2 | 3 | 4;
export const ATS_STAGES: readonly AtsStage[] = [1, 2, 3, 4];
export const LAST_STAGE: AtsStage = 4;

/** Parts of the CV an ATS reads, and how many of them it read in the end (5 of 6). */
export const ATS_TOTAL = readout.fields.length;
export const ATS_READ = readout.fields.filter((field) => field.read).length;

/** What one state shows. */
export interface AtsFrame {
  stage: AtsStage;
  /** The pill in the status row: waiting, scanning (with a spinner), or the amber issue count. */
  pill: "waiting" | "scanning" | "issue";
  subtitle: "submitted" | "reading" | "read";
  /** The field rows: none yet, each scanning with a spinner, or settled (read green, not amber). */
  rows: "none" | "scanning" | "settled";
  /** The scan line crosses the CV (state 2 only). */
  scanning: boolean;
  /** The Languages table has its amber outline and "Table not read" tag (from state 3). */
  tableFlagged: boolean;
  /** The bar is filled green and the chips are in (state 4). */
  result: boolean;
}

export function atsFrame(stage: AtsStage): AtsFrame {
  return {
    stage,
    pill: stage === 1 ? "waiting" : stage === 4 ? "issue" : "scanning",
    subtitle: stage === 1 ? "submitted" : stage === 4 ? "read" : "reading",
    rows: stage === 1 ? "none" : stage === 2 ? "scanning" : "settled",
    scanning: stage === 2,
    tableFlagged: stage >= 3,
    result: stage === 4,
  };
}

/** waiting: not yet half visible. playing: a run is going. done: resting on state 4. */
export type AtsStatus = "waiting" | "playing" | "done";

export interface AtsState {
  status: AtsStatus;
  stage: AtsStage;
  /** The score as it counts: "{read} of 6". */
  read: number;
  /** Goes up with every run, so a replay starts a fresh one. */
  run: number;
}

export type AtsAction =
  | { type: "visible" }
  | { type: "stage"; stage: AtsStage }
  | { type: "count"; read: number }
  | { type: "finish" }
  | { type: "replay" };

export const ATS_INITIAL: AtsState = { status: "waiting", stage: 1, read: 0, run: 0 };

const FINISHED = { status: "done", stage: LAST_STAGE, read: ATS_READ } as const;

export function atsReducer(state: AtsState, action: AtsAction): AtsState {
  switch (action.type) {
    case "visible":
      // Plays once when about half visible; after that only Replay restarts it.
      return state.status === "waiting" ? { ...state, status: "playing" } : state;
    case "stage":
      return state.status === "playing" ? { ...state, stage: action.stage } : state;
    case "count":
      return state.status === "playing"
        ? { ...state, read: Math.min(ATS_READ, Math.max(0, Math.round(action.read))) }
        : state;
    case "finish":
      return { ...state, ...FINISHED };
    case "replay":
      return { status: "playing", stage: 1, read: 0, run: state.run + 1 };
  }
}

/** What to draw: reduced motion always shows state 4, finished, with no Replay. */
export function atsView(
  state: AtsState,
  reduced: boolean,
): { frame: AtsFrame; read: number; replay: boolean } {
  if (reduced) return { frame: atsFrame(LAST_STAGE), read: ATS_READ, replay: false };
  return { frame: atsFrame(state.stage), read: state.read, replay: state.status === "done" };
}

/** When each state starts, in ms from the start of a run, and when the score counts. */
export function atsSchedule(): { stages: { stage: AtsStage; at: number }[]; countMs: number } {
  let at = 0;
  const stages = ATS_STAGES.map((stage, index) => {
    const step = { stage, at };
    at += HOME_ATS_STAGE_MS[index] ?? 0;
    return step;
  });
  return { stages, countMs: HOME_ATS_COUNT_MS };
}
