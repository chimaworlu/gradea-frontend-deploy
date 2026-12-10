import {
  GENERAL_FADE_MS,
  GENERAL_HIGHLIGHT_MS,
  HOME_ATS_CHIP_STAGGER_MS,
  HOW_FILE_SLIDE_MS,
  SMART_PAUSE_MS,
} from "../config";
import { getContent } from "../content";
import { ATS_READ, LAST_STAGE, atsFrame, atsSchedule, type AtsStage } from "./ats";
import { HERO_MS, heroFrame } from "./general";
import { revealDelay } from "./motion";
import { linesFrame, linesSchedule, progress } from "./sequence";
import { MATCH_CARD_MS, matchCardFrame } from "./smart-target";

/**
 * What each panel of the How it works page (G11) shows at a point in its sequence, from the G11
 * notes. Pure: the components draw a frame, the tests read one. Every panel waits for its text
 * column, whose points fade in one after another.
 */

const text = getContent("marketing/how-it-works");

/** When the text column is in and its panel may start. */
function afterText(points: readonly string[]): number {
  return revealDelay(points.length) + GENERAL_FADE_MS;
}

/* ---- The pills: which section is being read ---- */

/** The last section whose top has passed the reading line; the first one from the top of the page. */
export function readingSection(tops: readonly number[], line: number): number {
  return Math.max(
    0,
    tops.findLastIndex((top) => top <= line),
  );
}

/** The parts of window a pill needs. */
interface PillPage {
  readonly document: {
    getElementById(id: string): Pick<HTMLElement, "focus" | "scrollIntoView"> | null;
  };
  readonly location: Pick<Location, "hash" | "pathname" | "search">;
  readonly history: Pick<History, "state" | "replaceState">;
}

/**
 * A picked pill: moves to its section and leaves no #section in the address, so a reload starts at
 * the top (reload-scroll.ts treats an address with one as a link to that section). One the visitor
 * arrived with is out of date after a pick, so it goes too. False if the section is not there.
 */
export function goToSection(page: PillPage, id: string, reduced: boolean): boolean {
  const section = page.document.getElementById(id);
  if (section === null) return false;
  const { hash, pathname, search } = page.location;
  if (hash !== "") page.history.replaceState(page.history.state, "", pathname + search);
  section.focus({ preventScroll: true });
  section.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
  return true;
}

/* ---- 01 Upload: the file slides into the box, the box shows it, Entry-Level is highlighted ---- */

const FILE_AT = afterText(text.upload.points);
const ADDED_AT = FILE_AT + HOW_FILE_SLIDE_MS;
const LEVEL_AT = ADDED_AT + GENERAL_FADE_MS + SMART_PAUSE_MS;
export const UPLOAD_MS = LEVEL_AT + GENERAL_HIGHLIGHT_MS;

export function uploadFrame(ms: number) {
  return {
    /** The small file chip's way into the box, 0 to 1; undefined when it is not drawn. */
    slide: ms >= FILE_AT && ms < ADDED_AT ? progress(ms, FILE_AT, HOW_FILE_SLIDE_MS) : undefined,
    added: ms >= ADDED_AT,
    highlight: ms >= LEVEL_AT && ms < UPLOAD_MS,
  };
}

/* ---- 02 Scores and 05 Smart Target: the cards of the General and Smart Target pages ---- */

const SCORES_AT = afterText(text.scores.points);
export const SCORES_MS = SCORES_AT + HERO_MS;

export function scoresFrame(ms: number) {
  return { started: ms >= SCORES_AT, card: heroFrame(ms - SCORES_AT) };
}

const MATCH_AT = afterText(text.match.points);
export const MATCH_MS = MATCH_AT + MATCH_CARD_MS;

export function matchFrame(ms: number) {
  return { started: ms >= MATCH_AT, card: matchCardFrame(ms - MATCH_AT) };
}

/* ---- 03 ATS view: the homepage's four states, then one highlight on what was lost ---- */

const ATS_AT = afterText(text.ats.points);
const ats = atsSchedule();
const ATS_RESULT_AT = ATS_AT + (ats.stages.find(({ stage }) => stage === LAST_STAGE)?.at ?? 0);
const { chips } = getContent("marketing/home").ats.readout;
/** Every label and chip is in: they come one after another, the lost ones last. */
const CHIPS_IN_AT =
  ATS_RESULT_AT +
  chips.reduce((count, group) => count + group.items.length + 1, 0) * HOME_ATS_CHIP_STAGGER_MS +
  GENERAL_FADE_MS;
export const ATS_VIEW_MS = CHIPS_IN_AT + GENERAL_HIGHLIGHT_MS;

export function atsViewFrame(ms: number) {
  const stage: AtsStage = ats.stages.findLast((step) => ms >= ATS_AT + step.at)?.stage ?? 1;
  return {
    frame: atsFrame(stage),
    read: Math.round(ATS_READ * progress(ms, ATS_RESULT_AT, ats.countMs)),
    highlightLost: ms >= CHIPS_IN_AT && ms < ATS_VIEW_MS,
  };
}

/* ---- 04 Flagged lines: two lines type with their reasons, then the locked one, then its note ---- */

const flagged = linesSchedule(
  text.lines.examples.map((example) => example.text),
  afterText(text.lines.points),
);
const NOTE_AT = flagged.end + GENERAL_FADE_MS;
export const LINES_MS = NOTE_AT + GENERAL_FADE_MS;

export function flaggedFrame(ms: number) {
  return {
    lines: linesFrame(ms, flagged),
    lockedShown: ms >= flagged.end,
    noteShown: ms >= NOTE_AT,
  };
}
