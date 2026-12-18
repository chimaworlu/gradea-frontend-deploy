import { apiRequest, type ApiResult } from "../api/client";
import {
  AutoFixLinesResponse,
  AutoFixRespondResponse,
  AutoFixResponse,
  AutoFixLinkKey,
  AutoFixSkipResponse,
  CATEGORY_ISSUES,
  UndoChangeResponse,
  type AutoFixAnswer,
  type AutoFixAnswersRequest,
  type AutoFixChange,
  type AutoFixRequest,
  type AutoFixRespondRequest,
  type CvPanelSection,
  type ErrorCode,
  type LineIssue,
  type ScoreCategory,
  type WorkingCopyChange,
} from "../api/shared";
import { errorMessage, getContent } from "../content";
import { lineMeta } from "./result";
import type { Viewer } from "./upload";

// AutoFix on the results page (Build Plan Phase 4, PRD Section 13, C3 to C6). The server writes
// every draft and checks it against the CV; the page only shows it. A line's text and the facts
// typed into C5 go out in these requests only: never logged, stored in the browser, put in the
// address or sent to analytics (PRD Section 19).

/**
 * Who can use AutoFix on this page. The server checks the plan on every request (a Free user with
 * no try left gets autofix_trial_used); this only decides what the page shows.
 */
export type AutoFixPlan = "pro" | "free" | "none";

export function autoFixPlan(viewer: Viewer | undefined): AutoFixPlan {
  if (viewer?.kind !== "signedIn") return "none";
  return viewer.user.subscription_status === "free" ? "free" : "pro";
}

/**
 * The line a popup works on: its id, its place on the CV and its own text. A General flagged line
 * also carries its issue and the category its card is shown under; a line to tailor has neither.
 */
export type AutoFixLine = {
  lineId: string;
  meta: string;
  text: string;
  issue?: LineIssue;
  category?: ScoreCategory;
};

/**
 * The category sent with an AutoFix request: on PRO, the one whose card the line is shown under,
 * since PRO sees a line's flags in every category (SRS Section 4). Free sees one category, and a
 * Job-specific line has none, so neither sends it.
 */
export function autoFixCategory(plan: AutoFixPlan, line: AutoFixLine): ScoreCategory | undefined {
  return plan === "pro" ? line.category : undefined;
}

/**
 * The issues AutoFix fixes in Gradea's own code, with no AI: asking again gives the same draft,
 * so the draft has no "Try another version". The contract has no field that says a draft was
 * made by code, so this goes by the line's issue.
 */
const CODE_FIXED_ISSUES: readonly LineIssue[] = [
  "date_format_inconsistent",
  "date_ambiguous",
  "section_name_nonstandard",
  // The addresses typed into the link boxes are written in by code (1 Dec).
  "link_without_address",
];

export function fixedInCode(line: AutoFixLine): boolean {
  return line.issue !== undefined && CODE_FIXED_ISSUES.includes(line.issue);
}

/** True for a flag of ATS & Formatting: a missing detail, not a result to describe. */
export function atsIssue(line: AutoFixLine): boolean {
  const ats: readonly LineIssue[] = CATEGORY_ISSUES.ats_formatting;
  return line.issue !== undefined && ats.includes(line.issue);
}

/**
 * Which placeholder the C5 box shows: a web address for a link with no address, a plain prompt
 * for the other ATS flags and for a line with no issue (a line to tailor), and "Add the real
 * result" for the result flags (Impact, Leadership, Brevity).
 */
export function questionPlaceholder(line: AutoFixLine): "link" | "other" | "result" {
  if (line.issue === "link_without_address") return "link";
  if (line.issue === undefined || atsIssue(line)) return "other";
  return "result";
}

/**
 * Whether "I don't know" (C5) offers Magic Write: not for an ATS flag, which asks for a detail
 * such as an address or a date that no bullet can stand in for.
 */
export function dontKnowOffersMagicWrite(line: AutoFixLine): boolean {
  return !atsIssue(line);
}

/**
 * The text shown in place of each changed line, by line id, for the cards and the CV panel: an
 * approved AutoFix, or a skills line with words added (C2 Add to Skills, whose text already has
 * the line's AutoFix in it, so the later change wins), or a Magic Write bullet that replaced its
 * line (4 Dec). A Magic Write bullet added as a new line is not a change of one (see addedBullets
 * in magic-write.ts).
 */
export function changedLines(workingCopy: readonly WorkingCopyChange[]): Map<string, string> {
  return new Map(
    workingCopy
      .filter((change) => change.source !== "magic_write" || replacesItsLine(change))
      .map((change) => [change.line_id, change.text]),
  );
}

/**
 * A draft whose line is whole: no blank part is open, so it has its text (18 Dec, draft first). Only
 * such a draft can be shown as "After", approved or put in the working copy.
 */
export type ReadyChange = AutoFixChange & { draft_text: string };

export function readyChange(change: AutoFixChange): ReadyChange | undefined {
  return change.draft_text === null ? undefined : { ...change, draft_text: change.draft_text };
}

/**
 * The working copy after "Use this version": the change replaces any earlier one of its line.
 * `category` is the one whose card the line was approved from (null for a line to tailor); the
 * server stores the same one, and sends it with the next result.
 */
export function withApproved(
  workingCopy: readonly WorkingCopyChange[],
  change: ReadyChange,
  category: ScoreCategory | null,
): WorkingCopyChange[] {
  return [
    ...workingCopy.filter((item) => item.line_id !== change.line_id),
    {
      change_id: change.change_id,
      line_id: change.line_id,
      source: "autofix",
      text: change.draft_text,
      // AutoFix shows its text in place of the line, so it has no placement (only Magic Write).
      placement: null,
      category,
      keyword: null,
    },
  ];
}

/**
 * A Magic Write bullet approved in place of its flagged line (4 Dec): no placement, and shown
 * like an AutoFix change. One added as a new line has its placement.
 */
export function replacesItsLine(change: WorkingCopyChange): boolean {
  return change.source === "magic_write" && change.placement === null;
}

/**
 * How many approved changes fixed a flag in each category: AutoFix, and a Magic Write bullet that
 * replaced its line. A new Magic Write line and a change with no category (a line to tailor, an
 * old change) count nowhere.
 */
export function fixedByCategory(
  workingCopy: readonly WorkingCopyChange[],
): Map<ScoreCategory, number> {
  const fixed = new Map<ScoreCategory, number>();
  for (const change of workingCopy) {
    const fixes = change.source === "autofix" || replacesItsLine(change);
    if (!fixes || change.category === null) continue;
    fixed.set(change.category, (fixed.get(change.category) ?? 0) + 1);
  }
  return fixed;
}

/**
 * A category's issue count as shown: the server's count less the changes that fixed one of its
 * flags, never below the lines it still has flagged (and never below 0). The score is never
 * changed here: only a new scan scores again.
 */
export function shownIssueCount(serverCount: number, fixed: number, stillFlagged: number): number {
  return Math.max(serverCount - fixed, stillFlagged, 0);
}

/** The address typed in each link box (C5), by the box's key. */
export type LinkAnswers = Partial<Record<AutoFixLinkKey, string>>;

/** The boxes with an address, trimmed; an empty box is left out (its word stays as written). */
export function filledLinks(values: LinkAnswers): LinkAnswers {
  const filled: LinkAnswers = {};
  for (const key of AutoFixLinkKey.options) {
    const value = values[key]?.trim() ?? "";
    if (value !== "") filled[key] = value;
  }
  return filled;
}

/** "Rewrite with this" needs at least one address. */
export function canSendLinks(values: LinkAnswers): boolean {
  return Object.keys(filledLinks(values)).length > 0;
}

/** The working copy after an Undo. */
export function withoutChange(
  workingCopy: readonly WorkingCopyChange[],
  changeId: string,
): WorkingCopyChange[] {
  return workingCopy.filter((item) => item.change_id !== changeId);
}

/**
 * A Free user's one try: available, or used. Used when the result says so (autofix_trial_used,
 * PRD FR-25), and also once the working copy has a change, a draft was shown on this page, or the
 * server answered autofix_trial_used, so the page never waits for a reload to show it.
 */
export type FreeTrial = "available" | "used";

export function freeTrial(
  workingCopy: readonly WorkingCopyChange[],
  usedHere: boolean,
  usedOnServer: boolean,
): FreeTrial {
  return usedOnServer || usedHere || workingCopy.length > 0 ? "used" : "available";
}

/** What a line's AutoFix button looks like: usable, locked to PRO, or not there. */
export type AutoFixButtonState = "ready" | "locked" | "none";

export function autoFixButton(plan: AutoFixPlan, trial: FreeTrial): AutoFixButtonState {
  if (plan === "pro") return "ready";
  if (plan === "free") return trial === "available" ? "ready" : "locked";
  return "none";
}

/** Each CV line's text and place, by id, so a change can show its original line. */
export function cvLinesById(cv: readonly CvPanelSection[]): Map<string, AutoFixLine> {
  const lines = new Map<string, AutoFixLine>();
  for (const section of cv) {
    for (const line of section.lines) {
      lines.set(line.line_id, { lineId: line.line_id, meta: lineMeta(line), text: line.text });
    }
  }
  return lines;
}

/**
 * POST /api/scan/:id/autofix/:lineId: a draft, or one question. After C5 the answer goes in
 * `facts`, used as written, or for a link with no address one address per box in `links`;
 * `category` says which of the line's flags to fix (PRO, General only). `addFact` is "Add a fact"
 * (18 Dec): it reopens the line's questions once (no screen sends it yet).
 * Asking again for the same line gives another version.
 */
export function requestAutoFix(
  scanSessionId: string,
  lineId: string,
  options: {
    facts?: readonly string[];
    links?: LinkAnswers;
    category?: ScoreCategory;
    addFact?: true;
  },
  fetchFn?: typeof fetch,
): Promise<ApiResult<AutoFixResponse>> {
  const body: AutoFixRequest = {
    ...(options.facts === undefined ? {} : { facts: [...options.facts] }),
    ...(options.links === undefined ? {} : { links: options.links }),
    ...(options.category === undefined ? {} : { category: options.category }),
    ...(options.addFact === undefined ? {} : { add_fact: options.addFact }),
  };
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/autofix/${encodeURIComponent(lineId)}`,
    body,
    response: AutoFixResponse,
    fetchFn,
  });
}

/**
 * POST /api/scan/:id/autofix/:lineId/answers (18 Dec): the answers to an open draft's blanks, by
 * blank id, in one round. The server answers like the main route, with a draft with no blank or
 * kept_original. No screen sends it yet (the blank fields are the next step).
 */
export function answerAutoFixBlanks(
  scanSessionId: string,
  lineId: string,
  changeId: string,
  answers: readonly AutoFixAnswer[],
  fetchFn?: typeof fetch,
): Promise<ApiResult<AutoFixResponse>> {
  const body: AutoFixAnswersRequest = { change_id: changeId, answers: [...answers] };
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/autofix/${encodeURIComponent(lineId)}/answers`,
    body,
    response: AutoFixResponse,
    fetchFn,
  });
}

/** POST /api/scan/:id/autofix/:lineId/skip (18 Dec, "Skip this line"). No screen sends it yet. */
export function skipAutoFixLine(
  scanSessionId: string,
  lineId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<AutoFixSkipResponse>> {
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/autofix/${encodeURIComponent(lineId)}/skip`,
    response: AutoFixSkipResponse,
    fetchFn,
  });
}

/**
 * GET /api/scan/:id/autofix/lines (18 Dec): which lines were asked, skipped, or can still "Add a
 * fact". No screen reads it yet.
 */
export function autoFixLines(
  scanSessionId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<AutoFixLinesResponse>> {
  return apiRequest({
    method: "GET",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/autofix/lines`,
    response: AutoFixLinesResponse,
    fetchFn,
  });
}

/** POST /api/scan/:id/autofix/:lineId/respond: "Use this version" or "Reject". */
export function respondAutoFix(
  scanSessionId: string,
  lineId: string,
  changeId: string,
  decision: AutoFixRespondRequest["decision"],
  fetchFn?: typeof fetch,
): Promise<ApiResult<AutoFixRespondResponse>> {
  const body: AutoFixRespondRequest = { change_id: changeId, decision };
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/autofix/${encodeURIComponent(lineId)}/respond`,
    body,
    response: AutoFixRespondResponse,
    fetchFn,
  });
}

/** POST /api/scan/:id/changes/:changeId/undo: the line shows its original text again. */
export function undoChange(
  scanSessionId: string,
  changeId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<UndoChangeResponse>> {
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/changes/${encodeURIComponent(changeId)}/undo`,
    response: UndoChangeResponse,
    fetchFn,
  });
}

/** What the popup shows after a request for a draft. */
/** One address box of a link question: the site's key and the word as written in the CV. */
export type LinkField = { key: AutoFixLinkKey; label: string };

export type AutoFixOutcome =
  | { kind: "draft"; change: ReadyChange; freeTriesLeft: number | null }
  | { kind: "question"; question: string; fields?: LinkField[] }
  /**
   * No draft to show: no safe draft (autofix_failed), the line kept as it is (kept_original), or,
   * until the blank fields are built, a draft with blanks. `trySpent` is true only for a Free
   * draft with blanks: the server counts it as the try, so the page must not say it was not used.
   */
  | { kind: "failed"; trySpent: boolean }
  /** The PRO fair-use pause began: the popup closes and the page shows the D2 banner. */
  | { kind: "paused"; until: string }
  /** An address the server refused, said under the box it names (C5 link boxes). */
  | { kind: "linkError"; field: AutoFixLinkKey | undefined; message: string }
  | { kind: "trialUsed"; message: string }
  | { kind: "error"; message: string };

export function autoFixOutcome(result: ApiResult<AutoFixResponse>): AutoFixOutcome {
  if (result.kind === "ok") {
    const data = result.data;
    switch (data.outcome) {
      case "draft": {
        const change = readyChange(data.change);
        // A draft with blanks (18 Dec) has no line to show until its blanks are answered. The
        // blank fields are not built yet, so it falls back to C6 for now.
        if (change === undefined)
          return { kind: "failed", trySpent: data.free_tries_left !== null };
        return { kind: "draft", change, freeTriesLeft: data.free_tries_left };
      }
      // The line stays as it is and no try was spent (18 Dec). The server's `message` is not
      // shown: page wording lives in content, and C6 already says the line stays as it is.
      case "kept_original":
        return { kind: "failed", trySpent: false };
      case "question":
        return data.fields === undefined
          ? { kind: "question", question: data.question }
          : { kind: "question", question: data.question, fields: data.fields };
    }
  }
  if (result.kind === "network") {
    return { kind: "error", message: getContent("shared/errors").network };
  }
  // No safe draft: nothing changed and no try was used (C6).
  if (result.code === "autofix_failed") return { kind: "failed", trySpent: false };
  if (result.code === "fair_use_paused" && result.pauseUntil !== undefined) {
    return { kind: "paused", until: result.pauseUntil };
  }
  if (result.code === "autofix_link_invalid" || result.code === "autofix_link_required") {
    const field = AutoFixLinkKey.safeParse(result.field);
    return {
      kind: "linkError",
      field: field.success ? field.data : undefined,
      message: errorMessage(result.code),
    };
  }
  if (result.code === "autofix_trial_used") {
    return { kind: "trialUsed", message: errorMessage(result.code) };
  }
  return { kind: "error", message: errorMessage(result.code) };
}

/** The wording for a failed "Use this version", "Reject" or Undo. */
export function problemText(
  result: { kind: "error"; code: ErrorCode } | { kind: "network" },
): string {
  return result.kind === "network"
    ? getContent("shared/errors").network
    : errorMessage(result.code);
}
