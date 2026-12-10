import {
  GENERAL_BAR_STAGGER_MS,
  GENERAL_COUNT_MS,
  GENERAL_FADE_MS,
  GENERAL_HIGHLIGHT_MS,
  GENERAL_LINE_GAP_MS,
  GENERAL_POINTER_MS,
  GENERAL_PRESS_MS,
  GENERAL_REGION_HOLD_MS,
  GENERAL_TRACK_MS,
  SMART_PAUSE_MS,
} from "../config";
import { getContent } from "../content";
import { lockedClickFrame, lockedClickSchedule } from "./free-demo";
import { typedText } from "./motion";
import { counted, linesFrame, linesSchedule, progress, typingMs } from "./sequence";

/**
 * What each section of the Smart Target page (G3) shows at a point in its sequence, from the G3
 * notes. Pure: the components draw a frame, the tests read one.
 */

const { match, hero, link, shows, tailored, free } = getContent("marketing/smart-target");

/** How many of the parts that come in one after another are showing. */
function partsShown(ms: number, at: number, count: number, apartMs: number): number {
  return ms < at ? 0 : Math.min(count, Math.floor((ms - at) / apartMs) + 1);
}

/** The Found rows one by one, then the Missing ones. */
function keywordsAt(ms: number, at: number) {
  const missingAt = at + match.found.length * GENERAL_BAR_STAGGER_MS;
  return {
    found: partsShown(ms, at, match.found.length, GENERAL_BAR_STAGGER_MS),
    missing: partsShown(ms, missingAt, match.missing.length, GENERAL_BAR_STAGGER_MS),
  };
}
const KEYWORDS_MS =
  (match.found.length + match.missing.length) * GENERAL_BAR_STAGGER_MS + GENERAL_FADE_MS;

/* ---- Hero, two things at once from load: the card plays, and the composer types ---- */

/** The card, about 2 seconds: the ring, the Found rows, the Missing rows, then one highlight. */
const CARD_KEYWORDS_AT = GENERAL_COUNT_MS;
const CARD_HIGHLIGHT_AT = CARD_KEYWORDS_AT + KEYWORDS_MS;
/** When the card's rows are all in, for the tests. */
export const SMART_CARD_MS = CARD_HIGHLIGHT_AT;

/** The composer: the job types, the pointer picks From a link, the link types. */
const JOB_AT = GENERAL_FADE_MS;
const TAB_POINTER_AT = JOB_AT + typingMs(hero.sampleJob) + SMART_PAUSE_MS;
const TAB_CLICK_AT = TAB_POINTER_AT + GENERAL_POINTER_MS;
const LINK_AT = TAB_CLICK_AT + GENERAL_FADE_MS;
const HELPER_AT = LINK_AT + typingMs(hero.sampleLink);
export const SMART_HERO_MS = Math.max(
  CARD_HIGHLIGHT_AT + GENERAL_HIGHLIGHT_MS,
  HELPER_AT + GENERAL_FADE_MS,
);

/** The sample match card on its own (also G11 section 05). */
export const MATCH_CARD_MS = CARD_HIGHLIGHT_AT + GENERAL_HIGHLIGHT_MS;

export function matchCardFrame(ms: number) {
  return {
    track: progress(ms, 0, GENERAL_TRACK_MS),
    score: counted(match.score, ms, 0),
    ...keywordsAt(ms, CARD_KEYWORDS_AT),
    highlight: ms >= CARD_HIGHLIGHT_AT && ms < CARD_HIGHLIGHT_AT + GENERAL_HIGHLIGHT_MS,
  };
}

export function smartHeroFrame(ms: number) {
  const source: "paste" | "link" = ms >= TAB_CLICK_AT ? "link" : "paste";
  return {
    composer: {
      source,
      typed:
        source === "link"
          ? typedText(hero.sampleLink, ms - LINK_AT)
          : typedText(hero.sampleJob, ms - JOB_AT),
      helperShown: ms >= HELPER_AT,
      pointer: {
        shown: ms >= TAB_POINTER_AT && ms < TAB_CLICK_AT + SMART_PAUSE_MS,
        pressed: ms >= TAB_CLICK_AT && ms < TAB_CLICK_AT + GENERAL_PRESS_MS,
      },
    },
    ...matchCardFrame(ms),
  };
}

/* ---- Paste a link: the link types, the job loads, its lines and keywords come in ---- */

const JOB_KEYWORDS = link.lines.flat().filter((part) => part.keyword !== "").length;
const URL_AT = SMART_PAUSE_MS;
const URL_HELPER_AT = URL_AT + typingMs(link.url);
const ARROW_AT = URL_HELPER_AT + GENERAL_FADE_MS;
const JOB_CARD_AT = ARROW_AT + GENERAL_FADE_MS;
const JOB_LINES_AT = JOB_CARD_AT + GENERAL_FADE_MS * 2;
const TINTS_AT = JOB_LINES_AT + GENERAL_FADE_MS * (link.lines.length + 1);
const CAPTION_AT = TINTS_AT + GENERAL_FADE_MS * JOB_KEYWORDS;
const LOGOS_AT = CAPTION_AT + GENERAL_FADE_MS;
export const LINK_MS = LOGOS_AT + GENERAL_FADE_MS;

export function linkFrame(ms: number) {
  return {
    typedMs: ms - URL_AT,
    helperShown: ms >= URL_HELPER_AT,
    arrowShown: ms >= ARROW_AT,
    jobShown: ms >= JOB_CARD_AT,
    lines: partsShown(ms, JOB_LINES_AT, link.lines.length, GENERAL_FADE_MS),
    tints: partsShown(ms, TINTS_AT, JOB_KEYWORDS, GENERAL_FADE_MS),
    captionShown: ms >= CAPTION_AT,
    logosShown: ms >= LOGOS_AT,
  };
}

/* ---- What your match shows: score, keywords, lines, each with its numbered badge ---- */

const KEYWORDS_BADGE_AT = GENERAL_TRACK_MS + GENERAL_COUNT_MS + SMART_PAUSE_MS;
const KEYWORDS_AT = KEYWORDS_BADGE_AT + GENERAL_FADE_MS;
const LINES_BADGE_AT = KEYWORDS_AT + KEYWORDS_MS + SMART_PAUSE_MS;
const showsLines = linesSchedule(
  shows.lines.map((line) => line.text),
  LINES_BADGE_AT + GENERAL_FADE_MS,
);
export const SHOWS_MS = showsLines.end;

export function showsFrame(ms: number) {
  return {
    badges: {
      score: ms > 0,
      keywords: ms >= KEYWORDS_BADGE_AT,
      lines: ms >= LINES_BADGE_AT,
    },
    track: progress(ms, 0, GENERAL_TRACK_MS),
    score: counted(match.score, ms, GENERAL_TRACK_MS),
    ...keywordsAt(ms, KEYWORDS_AT),
    lines: linesFrame(ms, showsLines),
  };
}

/* ---- From generic to tailored: one row after another, Before and After both typing ---- */

let rowAt = 0;
const tailoredTimes = tailored.examples.map((example) => {
  const nameAt = rowAt;
  const beforeTypeAt = nameAt + GENERAL_FADE_MS;
  const reasonAt = beforeTypeAt + typingMs(example.before);
  const arrowAt = reasonAt + SMART_PAUSE_MS;
  const afterTypeAt = arrowAt + GENERAL_FADE_MS;
  const noteAt = afterTypeAt + typingMs(example.after);
  rowAt = noteAt + GENERAL_LINE_GAP_MS;
  return { nameAt, beforeTypeAt, reasonAt, arrowAt, afterTypeAt, noteAt };
});
export const TAILORED_MS = rowAt;

export function tailoredFrame(ms: number) {
  return tailoredTimes.map((row) => ({
    nameShown: ms >= row.nameAt,
    beforeShown: ms >= row.nameAt,
    beforeTypedMs: ms - row.beforeTypeAt,
    reasonShown: ms >= row.reasonAt,
    arrowShown: ms >= row.arrowAt,
    afterShown: ms >= row.arrowAt,
    typedMs: ms - row.afterTypeAt,
    noteShown: ms >= row.noteAt,
  }));
}

/* ---- What Free shows: counts, the open group, AutoFix, the locked part, then the pointer ---- */

const OPEN_AT = free.groups.length * GENERAL_BAR_STAGGER_MS + GENERAL_FADE_MS;
const FOUND_AT = OPEN_AT + GENERAL_FADE_MS;
const MISSING_AT = FOUND_AT + GENERAL_FADE_MS;
const freeLines = linesSchedule(
  free.lines.map((line) => line.text),
  MISSING_AT + GENERAL_REGION_HOLD_MS,
);
const TEASER_AT = freeLines.end + GENERAL_HIGHLIGHT_MS + GENERAL_FADE_MS;

/** When things happen, also for the tests. */
export const SMART_FREE_TIMES = {
  ...lockedClickSchedule(freeLines.end, TEASER_AT + GENERAL_REGION_HOLD_MS),
  open: OPEN_AT,
  found: FOUND_AT,
  missing: MISSING_AT,
  teaser: TEASER_AT,
};
export const SMART_FREE_MS = SMART_FREE_TIMES.end;

export function smartFreeFrame(ms: number) {
  return {
    counts: partsShown(ms, 0, free.groups.length, GENERAL_BAR_STAGGER_MS),
    openShown: ms >= OPEN_AT,
    foundShown: ms >= FOUND_AT,
    missingShown: ms >= MISSING_AT,
    lines: linesFrame(ms, freeLines),
    teaserShown: ms >= TEASER_AT,
    ...lockedClickFrame(ms, SMART_FREE_TIMES),
  };
}
