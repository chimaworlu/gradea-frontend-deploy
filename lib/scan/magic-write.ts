import { apiRequest, type ApiResult } from "../api/client";
import {
  type FitPlace,
  MagicWriteRespondResponse,
  MagicWriteResponse,
  type MagicWriteChange,
  type MagicWriteEntryPoint,
  type MagicWriteRequest,
  type MagicWriteRespondRequest,
  type PlacementTarget,
  type WorkingCopyChange,
} from "../api/shared";
import { errorMessage, getContent } from "../content";

// Magic Write on the results pages (Build Plan Phase 4, PRD Section 13, C8 and C9). The server
// writes the bullet from the facts typed into C8 and checks it; the page only shows it. The facts
// live in the popup's memory and go out in the Magic Write request alone: never logged, stored in
// the browser, put in the address or sent to analytics (PRD Section 19).

/** Where Magic Write was opened from, and what goes with it. */
export type MagicWriteStart =
  | { entryPoint: "rail" | "weak_area" }
  // place (C2 Missing, Magic Write form): the role or project picked in the missing keyword
  // popup. With it the popup opens on the short form for that place.
  | { entryPoint: "missing_keyword"; keyword: string; place?: FitPlace }
  | { entryPoint: "autofix_unknown"; lineId: string };

/**
 * Which popup an entry point opens: C8 on PRO, the C9 locked popup on Free (no request is ever
 * sent, since the server would refuse it with pro_required), nothing for a guest.
 */
export function magicWritePopupFor(
  plan: "pro" | "free" | "none",
  start: MagicWriteStart,
): { kind: "write"; start: MagicWriteStart } | { kind: "locked" } | undefined {
  if (plan === "pro") return { kind: "write", start };
  if (plan === "free") return { kind: "locked" };
  return undefined;
}

/** The four C8 answers as typed. */
export type MagicWriteAnswers = { what: string; when: string; scale: string; outcome: string };

export const emptyAnswers: MagicWriteAnswers = { what: "", when: "", scale: "", outcome: "" };

/** "Write it" needs what they did; the other three are optional. */
export function canWrite(answers: MagicWriteAnswers): boolean {
  return answers.what.trim() !== "";
}

/**
 * A place's label inside a sentence: "Your role at EverTry" reads "your role at EverTry" after
 * "Adding to". Any other label (a project's own name) is kept as it is.
 */
export function placeInSentence(label: string): string {
  return /^Your /.test(label) ? `your ${label.slice(5)}` : label;
}

/** The role or project of the short form (C2 Missing, Magic Write form), if it opens on one. */
export function keywordPlace(start: MagicWriteStart): FitPlace | undefined {
  return start.entryPoint === "missing_keyword" ? start.place : undefined;
}

/**
 * The request body: the facts (an empty optional box is left out), the entry point, and the
 * keyword (missing_keyword only) or the line (autofix_unknown only), as the contract allows. With
 * a picked place (the short form) it sends place_id and only "what" and "outcome": the server
 * takes the dates from that entry and refuses a "when" with it (SRS Section 4, magic-write).
 */
export function magicWriteBody(
  start: MagicWriteStart,
  answers: MagicWriteAnswers,
): MagicWriteRequest {
  const optional = (value: string) => (value.trim() === "" ? undefined : value.trim());
  const facts = {
    what: answers.what.trim(),
    ...(optional(answers.when) === undefined ? {} : { when: optional(answers.when) }),
    ...(optional(answers.scale) === undefined ? {} : { scale: optional(answers.scale) }),
    ...(optional(answers.outcome) === undefined ? {} : { outcome: optional(answers.outcome) }),
  };
  const entryPoint: MagicWriteEntryPoint = start.entryPoint;
  if (start.entryPoint === "missing_keyword") {
    if (start.place !== undefined) {
      const outcome = optional(answers.outcome);
      return {
        facts: { what: facts.what, ...(outcome === undefined ? {} : { outcome }) },
        entry_point: entryPoint,
        keyword: start.keyword,
        place_id: start.place.id,
      };
    }
    return { facts, entry_point: entryPoint, keyword: start.keyword };
  }
  if (start.entryPoint === "autofix_unknown") {
    return { facts, entry_point: entryPoint, line_id: start.lineId };
  }
  return { facts, entry_point: entryPoint };
}

/** POST /api/scan/:id/magic-write: a bullet, where it can go, and the suggested place. */
export function requestMagicWrite(
  scanSessionId: string,
  body: MagicWriteRequest,
  fetchFn?: typeof fetch,
): Promise<ApiResult<MagicWriteResponse>> {
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/magic-write`,
    body,
    response: MagicWriteResponse,
    fetchFn,
  });
}

/**
 * POST /api/scan/:id/magic-write/:changeId/respond. "Add to my CV" approves under an entry, which
 * the contract requires; there is no approve without one.
 */
export function approveMagicWrite(
  scanSessionId: string,
  changeId: string,
  entryId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<MagicWriteRespondResponse>> {
  const body: MagicWriteRespondRequest = { decision: "approve", entry_id: entryId };
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/magic-write/${encodeURIComponent(changeId)}/respond`,
    body,
    response: MagicWriteRespondResponse,
    fetchFn,
  });
}

/** What the popup shows after "Write it". */
export type MagicWriteOutcome =
  | {
      kind: "draft";
      change: MagicWriteChange;
      placements: PlacementTarget[];
      suggestedEntryId: string | null;
    }
  | { kind: "failed" }
  /** The PRO fair-use pause began: the popup closes and the page shows the D2 banner. */
  | { kind: "paused"; until: string }
  | { kind: "error"; message: string };

export function magicWriteOutcome(result: ApiResult<MagicWriteResponse>): MagicWriteOutcome {
  if (result.kind === "ok") {
    return {
      kind: "draft",
      change: result.data.change,
      placements: result.data.placements,
      suggestedEntryId: result.data.suggested_entry_id,
    };
  }
  if (result.kind === "network") {
    return { kind: "error", message: getContent("shared/errors").network };
  }
  // No safe bullet: nothing was added (C8 Failed).
  if (result.code === "magic_write_failed") return { kind: "failed" };
  if (result.code === "fair_use_paused" && result.pauseUntil !== undefined) {
    return { kind: "paused", until: result.pauseUntil };
  }
  return { kind: "error", message: errorMessage(result.code) };
}

/**
 * The place picked first: the server's suggestion when it is one of the places, else the entry
 * picked in the missing keyword popup (the short form), else none.
 */
export function firstPlacement(
  placements: readonly PlacementTarget[],
  suggestedEntryId: string | null,
  pickedEntryId: string | null = null,
): string {
  const listed = (id: string | null): id is string =>
    id !== null && placements.some((item) => item.entry_id === id);
  if (listed(suggestedEntryId)) return suggestedEntryId;
  return listed(pickedEntryId) ? pickedEntryId : "";
}

/** A job or project as the dropdown shows it: "Product Designer, EverTry". */
export function placementLabel(target: PlacementTarget): string {
  return target.organization === null ? target.title : `${target.title}, ${target.organization}`;
}

/**
 * The working copy after "Add to my CV". The bullet is placed where the server says; its own
 * line id comes with the next result, so until then the change id stands in for it.
 */
export function withBullet(
  workingCopy: readonly WorkingCopyChange[],
  change: MagicWriteChange,
): WorkingCopyChange[] {
  if (change.placement === null) return [...workingCopy];
  return [
    ...workingCopy.filter((item) => item.change_id !== change.change_id),
    {
      change_id: change.change_id,
      line_id: change.change_id,
      source: "magic_write",
      text: change.draft_text,
      placement: change.placement,
      // A Magic Write bullet fixes no category's flag (the contract sends null).
      category: null,
      keyword: null,
    },
  ];
}

/** An added bullet as the CV panel shows it. */
export type AddedBullet = { id: string; text: string };

/**
 * The Magic Write bullets of the working copy, by the CV line they come right after, in the
 * order they were approved (the working copy is oldest first).
 */
export function addedBullets(
  workingCopy: readonly WorkingCopyChange[],
): Map<string, AddedBullet[]> {
  const bullets = new Map<string, AddedBullet[]>();
  for (const change of workingCopy) {
    if (change.source !== "magic_write" || change.placement === null) continue;
    const after = change.placement.after_line_id;
    bullets.set(after, [...(bullets.get(after) ?? []), { id: change.line_id, text: change.text }]);
  }
  return bullets;
}
