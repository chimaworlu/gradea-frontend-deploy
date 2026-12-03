import { apiRequest, type ApiResult } from "../api/client";
import {
  AddToSkillsResponse,
  type FitPlace,
  type KeywordGroup,
  type MatchedKeywordDetail,
  type MissingKeyword,
  type WorkingCopyChange,
} from "../api/shared";
import { fillPlaceholders, getContent } from "../content";

// C2 Keyword breakdown (Build Plan Phase 4): the matched and missing keyword popups on the
// Job-specific results page, and Add to Skills. The quotes and places come from the server, found
// in code from the CV and the job description; the page only shows them.

/** A matched keyword as its popup shows it. */
export type MatchedKeywordInfo = {
  keyword: string;
  group: KeywordGroup;
  detail?: MatchedKeywordDetail;
};

/** A missing keyword (PRO only: Free is never sent one) as its popup shows it. */
export type MissingKeywordInfo = { group: KeywordGroup } & MissingKeyword;

/** A matched keyword's details: the server sends them in the same order as `matched`. */
export function matchedDetail(
  details: readonly MatchedKeywordDetail[],
  keyword: string,
  index: number,
): MatchedKeywordDetail | undefined {
  const same = details[index];
  return same?.keyword === keyword ? same : details.find((item) => item.keyword === keyword);
}

/** "Mentioned 3 times." for a count above 0; nothing for 0, which is never shown. */
export function mentionText(count: number): string | undefined {
  const text = getContent("app/job-results").keywordPopup.mentioned;
  if (count <= 0) return undefined;
  return count === 1 ? text.one : fillPlaceholders(text.other, { count });
}

/** The places, the best fit first (the server already sends them so). */
export function orderedPlaces(places: readonly FitPlace[]): FitPlace[] {
  return [...places].sort((a, b) => Number(b.best_fit) - Number(a.best_fit));
}

/** What the primary button does for a place: a skills place takes the word as it is. */
export function placeAction(place: FitPlace): "skills" | "magic_write" {
  return place.kind === "skills_group" || place.kind === "skills_section"
    ? "skills"
    : "magic_write";
}

/** POST /api/scan/:id/add-to-skills: no AI call, not counted toward fair use, never paused. */
export function requestAddToSkills(
  scanSessionId: string,
  keyword: string,
  placeId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<AddToSkillsResponse>> {
  return apiRequest({
    method: "POST",
    path: `/api/scan/${encodeURIComponent(scanSessionId)}/add-to-skills`,
    body: { keyword, place_id: placeId },
    response: AddToSkillsResponse,
    fetchFn,
  });
}

/**
 * The working copy after Add to Skills. Every skills_add change of a line carries the line's
 * whole text as it is now, so the earlier ones of that line take the new text too. A line that
 * already had the word (`change` null) changes nothing.
 */
export function withSkillsAdd(
  workingCopy: readonly WorkingCopyChange[],
  answer: AddToSkillsResponse,
): WorkingCopyChange[] {
  if (answer.change === null) return [...workingCopy];
  const kept = workingCopy.map((item) =>
    item.source === "skills_add" && item.line_id === answer.line_id
      ? { ...item, text: answer.text }
      : item,
  );
  return [
    ...kept,
    {
      change_id: answer.change.change_id,
      line_id: answer.line_id,
      source: "skills_add",
      text: answer.text,
      placement: null,
      category: null,
    },
  ];
}

/**
 * After an Undo of an added skill: whether another skills_add change of the same line is still in
 * the working copy. Its text still has the undone word, and only the server knows the line's text
 * without it, so the page asks for the result again (never a guessed text).
 */
export function skillsLineNeedsRefresh(
  workingCopy: readonly WorkingCopyChange[],
  undone: WorkingCopyChange,
): boolean {
  return (
    undone.source === "skills_add" &&
    workingCopy.some(
      (item) =>
        item.source === "skills_add" &&
        item.line_id === undone.line_id &&
        item.change_id !== undone.change_id,
    )
  );
}

/** The skills_add texts of one line from a fresh result's working copy. */
export function withSkillsTextFrom(
  workingCopy: readonly WorkingCopyChange[],
  fresh: readonly WorkingCopyChange[],
  lineId: string,
): WorkingCopyChange[] {
  const text = fresh.find((item) => item.source === "skills_add" && item.line_id === lineId)?.text;
  if (text === undefined) return [...workingCopy];
  return workingCopy.map((item) =>
    item.source === "skills_add" && item.line_id === lineId ? { ...item, text } : item,
  );
}
