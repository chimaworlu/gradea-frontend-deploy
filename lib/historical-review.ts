import { apiRequest, type ApiResult } from "./api/client";
import {
  HistoricalReviewResponse,
  type AuthUser,
  type HistoryResponse,
  type MeResponse,
  type ScanResultResponse,
} from "./api/shared";
import { careerLevelLabel, fillPlaceholders, getContent } from "./content";
import { dayMonthYear } from "./dashboard";
import { HISTORY_PATH } from "./history";
import type { ScoredJobResult } from "./scan/result";

// F4 Historical Review (Build Plan Phase 5, PRD Section 15, FR-19): one past scan, read only, for
// an active PRO plan. GET /api/history/:id answers with the results page's own answer for that
// scan, so the page draws it with the live results components and their actions switched off.
// The server decides who may open it (403 pro_required, 404 not_found); nothing here does.

/** "/history/<id>": the saved copy of one scan, opened from a PRO row on History or the Dashboard. */
export function historicalReviewPath(scanSessionId: string): string {
  return `${HISTORY_PATH}/${encodeURIComponent(scanSessionId)}`;
}

/** GET /api/history/:id. Never cached by the server; asked once per page load. */
export function fetchHistoricalReview(
  scanSessionId: string,
  fetchFn?: typeof fetch,
): Promise<ApiResult<HistoricalReviewResponse>> {
  return apiRequest({
    method: "GET",
    path: `/api/history/${encodeURIComponent(scanSessionId)}`,
    response: HistoricalReviewResponse,
    fetchFn,
  });
}

/** The saved result as the page draws it: B3 for General, C1 for a scored Job-specific scan. */
export type SavedResult =
  | { kind: "general"; result: ScanResultResponse; score: number }
  | { kind: "job"; result: ScoredJobResult };

/**
 * The result inside a saved copy. The server lists only scored scans, so an unscored one is not
 * a saved copy that can be shown: undefined, and the page says it cannot be found. A score is
 * never made up.
 */
export function savedResult(review: HistoricalReviewResponse): SavedResult | undefined {
  const { result } = review;
  if (result.status !== "done") return undefined;
  if ("scan_type" in result) {
    const score = result.relevancy_score;
    return score === null
      ? undefined
      : { kind: "job", result: { ...result, relevancy_score: score } };
  }
  const score = result.overall_score;
  return score === null ? undefined : { kind: "general", result, score };
}

/** Why the server would not show the scan: no active PRO plan, or no such scan of the person's. */
export type Refusal = "pro_required" | "not_found";

export type ReviewLoad =
  | { kind: "ready"; user: AuthUser; review: HistoricalReviewResponse; saved: SavedResult }
  | { kind: "refused"; user: AuthUser | undefined; reason: Refusal }
  | { kind: "signedOut" }
  | { kind: "failed" };

/**
 * Only a real "not signed in" answer sends someone to log in, and only the contract's refusals
 * show the refusal page. A network or server failure shows a retry, so a bad connection never
 * looks like being signed out or like a missing scan.
 */
export function reviewLoad(
  me: ApiResult<MeResponse>,
  review: ApiResult<HistoricalReviewResponse>,
): ReviewLoad {
  const signedOut = (result: ApiResult<unknown>) =>
    result.kind === "error" && result.code === "not_signed_in";
  if (signedOut(me) || signedOut(review)) return { kind: "signedOut" };
  const user = me.kind === "ok" ? me.data.user : undefined;
  if (review.kind === "error") {
    if (review.code === "pro_required") return { kind: "refused", user, reason: "pro_required" };
    // A malformed id is no scan of the person's either.
    if (review.code === "not_found" || review.code === "validation_failed") {
      return { kind: "refused", user, reason: "not_found" };
    }
    return { kind: "failed" };
  }
  if (review.kind === "network" || user === undefined) return { kind: "failed" };
  const saved = savedResult(review.data);
  if (saved === undefined) return { kind: "refused", user, reason: "not_found" };
  return { kind: "ready", user, review: review.data, saved };
}

export type ReviewView = ReviewLoad | { kind: "loading" };

/**
 * A pro_required refusal is "Your PRO has ended" when GET /api/history says so, with the date the
 * saved scans are deleted; any other answer, or none, leaves the plain refusal.
 */
export function endedFrom(
  history: ApiResult<HistoryResponse> | undefined,
): { savedUntil: string | null } | undefined {
  if (history?.kind !== "ok" || !history.data.pro_ended) return undefined;
  return { savedUntil: history.data.saved_until };
}

// ---- Archive strip ---------------------------------------------------------------------------

/** "Scan from 12 Nov 2026". */
export function archiveTitle(review: HistoricalReviewResponse): string {
  return fillPlaceholders(getContent("app/historical-review").archive.title, {
    date: dayMonthYear(review.scanned_at),
  });
}

/**
 * "General · Entry level · Score 64 · This is a saved copy, so it cannot be changed.", or
 * "Job-specific · ... · Relevancy 72% · ...". The career level is left out when the scan has none.
 */
export function archiveLine(review: HistoricalReviewResponse, saved: SavedResult): string {
  const text = getContent("app/historical-review").archive;
  const score =
    saved.kind === "job"
      ? fillPlaceholders(text.score.smart_target, { score: saved.result.relevancy_score })
      : fillPlaceholders(text.score.general, { score: saved.score });
  const type = text.types[saved.kind === "job" ? "smart_target" : "general"];
  return review.career_level_used === null
    ? fillPlaceholders(text.lineNoLevel, { type, score })
    : fillPlaceholders(text.line, {
        type,
        level: careerLevelLabel(review.career_level_used),
        score,
      });
}
