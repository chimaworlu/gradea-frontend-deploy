import {
  ABOUT_CARD_STAGGER_MS,
  ABOUT_HERO_STAGGER_MS,
  ABOUT_LINE_STAGGER_MS,
  ABOUT_SCORE_ROW_STAGGER_MS,
  ABOUT_TEXT_STAGGER_MS,
  GENERAL_COUNT_MS,
  GENERAL_FADE_MS,
} from "../config";
import { getContent } from "../content";
import { HERO_MS, heroFrame } from "./general";
import { counted } from "./sequence";

/**
 * What the animated panels of the About page (G8) show at a point in their sequence, from the G8
 * notes. Pure: the components draw a frame, the tests read one.
 */

const { hero, why, score } = getContent("marketing/about");

/** The grey lines on each CV card, as shares of its width: the same on every card. */
export const CV_LINES = [1, 0.9, 1, 0.65, 0.85, 0.55] as const;

/* ---- Hero: the score card fades and rises with the pills, then its ring and bars play ---- */

/** The card comes in once the heading and line are in, as the pills do. */
const HERO_CARD_AT = 3 * ABOUT_HERO_STAGGER_MS;
const HERO_RING_AT = HERO_CARD_AT + GENERAL_FADE_MS;

/** The hero text and pills, one after another: eyebrow, heading, line, then the four pills. */
export const HERO_TEXT_ITEMS = 3 + hero.steps.length;

export function aboutHeroFrame(ms: number) {
  return { cardShown: ms >= HERO_CARD_AT, card: heroFrame(ms - HERO_RING_AT) };
}

export const ABOUT_HERO_MS = HERO_RING_AT + HERO_MS;

/* ---- Why I built it: the text, then the CV cards land in order, then the score counts up ---- */

/** The label, the line and the two paragraphs. */
export const WHY_TEXT_ITEMS = 2 + why.paragraphs.length;

/** The cards start once the text is in. */
const STACK_AT = (WHY_TEXT_ITEMS - 1) * ABOUT_TEXT_STAGGER_MS + GENERAL_FADE_MS;
const landAt = (card: number) => STACK_AT + card * ABOUT_CARD_STAGGER_MS;
const LAST_LINE_AT =
  landAt(why.cards.length - 1) + (CV_LINES.length - 1) * ABOUT_LINE_STAGGER_MS + GENERAL_FADE_MS;
const PILL_AT = LAST_LINE_AT;
const COUNT_AT = PILL_AT + GENERAL_FADE_MS;
export const STACK_MS = COUNT_AT + GENERAL_COUNT_MS;

export function stackFrame(ms: number) {
  return {
    /** First card at the back, last at the front: each lands, then its lines fill top to bottom. */
    cards: why.cards.map((_, card) => ({
      shown: ms >= landAt(card),
      lines: CV_LINES.map((_, line) => ms >= landAt(card) + line * ABOUT_LINE_STAGGER_MS),
    })),
    pillShown: ms >= PILL_AT,
    score: counted(why.sampleScore, ms, COUNT_AT),
  };
}

/* ---- How we score: the rows top to bottom, each bar growing as its number counts, the job last ---- */

const rowAt = (row: number) => GENERAL_FADE_MS + row * ABOUT_SCORE_ROW_STAGGER_MS;
const JOB_LABEL_AT = rowAt(score.rows.length);
const JOB_AT = JOB_LABEL_AT + GENERAL_FADE_MS;
export const SCORE_MS = JOB_AT + GENERAL_COUNT_MS;

export function scoreFrame(ms: number) {
  const row = (at: number, value: number) => ({ shown: ms >= at, value: counted(value, ms, at) });
  return {
    rows: score.rows.map((item, index) => row(rowAt(index), item.score)),
    jobLabelShown: ms >= JOB_LABEL_AT,
    job: row(JOB_AT, score.job.score),
  };
}
