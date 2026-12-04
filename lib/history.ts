import { apiRequest, type ApiResult } from "./api/client";
import { HistoryResponse, type AuthUser, type DashboardScan, type MeResponse } from "./api/shared";
import { fillPlaceholders, getContent } from "./content";
import { changeLabel, dayMonthYear } from "./dashboard";
import { scoreTone } from "./scan/result";

// F2 History (Build Plan Phase 5, PRD Section 15, FR-18, FR-19): the rules behind the page, kept
// apart from the screen so they can be tested without a browser. Everything shown comes from
// GET /api/history as it is: Free and ended PRO rows carry only date, type and score.

export const HISTORY_PATH = "/history";

/** List rows shown at first and added by each "Show more". */
export const HISTORY_PAGE_SIZE = 20;

/** The trend line shows the newest 20 scans of the chosen kind. */
export const CHART_LIMIT = 20;

/**
 * GET /api/history: every scored scan of the last 12 months, newest first, in one answer with
 * no paging. It is fetched once with type "all" and filtered here, so the switch makes no
 * request (AGENTS.md section 5).
 */
export function fetchHistory(fetchFn?: typeof fetch): Promise<ApiResult<HistoryResponse>> {
  return apiRequest({
    method: "GET",
    path: "/api/history?type=all",
    response: HistoryResponse,
    fetchFn,
  });
}

export type HistoryLoad =
  | { kind: "ready"; user: AuthUser; history: HistoryResponse }
  | { kind: "signedOut" }
  | { kind: "failed" };

/**
 * Only a real "not signed in" answer sends someone to log in; a network or server failure shows
 * a retry, so a bad connection never looks like being signed out.
 */
export function historyLoad(
  me: ApiResult<MeResponse>,
  history: ApiResult<HistoryResponse>,
): HistoryLoad {
  const signedOut = (result: ApiResult<unknown>) =>
    result.kind === "error" && result.code === "not_signed_in";
  if (signedOut(me) || signedOut(history)) return { kind: "signedOut" };
  if (me.kind === "ok" && history.kind === "ok") {
    return { kind: "ready", user: me.data.user, history: history.data };
  }
  return { kind: "failed" };
}

export type HistoryView = HistoryLoad | { kind: "loading" };

// ---- Versions --------------------------------------------------------------------------------

/**
 * No scans at all; PRO ended (the server says so); PRO (rows come with an id to open, which the
 * server sends only on an active plan); or Free (date, type and score only).
 */
export type HistoryVersion = "empty" | "ended" | "pro" | "free";

export function historyVersion(history: HistoryResponse): HistoryVersion {
  if (history.scans.length === 0) return "empty";
  if (history.pro_ended) return "ended";
  return history.scans.some((scan) => scan.scan_session_id !== null) ? "pro" : "free";
}

/** The top bar's "Scan a CV": only once the answer shows scans (No scans yet has its own). */
export function showsTopBarScan(view: HistoryView): boolean {
  return view.kind === "ready" && view.history.scans.length > 0;
}

/** "Your past results are saved until 12 Nov 2027. Get PRO again to open them." */
export function endedLine(savedUntil: string | null): string {
  const text = getContent("app/history").ended;
  return savedUntil === null
    ? text.bodyNoDate
    : fillPlaceholders(text.body, { date: dayMonthYear(savedUntil) });
}

// ---- Filter ----------------------------------------------------------------------------------

export const HISTORY_FILTERS = ["all", "general", "job_specific"] as const;
export type HistoryFilter = (typeof HISTORY_FILTERS)[number];

/** The scans of the chosen kind, still newest first. Job-specific scores are Relevancy scores. */
export function filterScans(scans: DashboardScan[], filter: HistoryFilter): DashboardScan[] {
  if (filter === "all") return scans;
  const type = filter === "general" ? "general" : "smart_target";
  return scans.filter((scan) => scan.scan_type === type);
}

/**
 * "+6 points since your last scan": the newest scan shown against the one before it of the same
 * kind, as the Dashboard does (General with General, Job-specific with Job-specific, never
 * across). In All that may skip scans of the other kind. Undefined, so the line is hidden, when
 * there is no earlier scan of that kind.
 */
export function changeLine(shown: DashboardScan[]): string | undefined {
  const [latest, ...older] = shown;
  if (latest === undefined) return undefined;
  const before = older.find((scan) => scan.scan_type === latest.scan_type);
  if (before === undefined) return undefined;
  const change = changeLabel(latest.score - before.score);
  if (change === undefined) return undefined;
  return fillPlaceholders(getContent("app/history").trend.change, { change });
}

// ---- Trend line ------------------------------------------------------------------------------

/** The newest CHART_LIMIT scans, oldest first, left to right. */
export function chartScans(shown: DashboardScan[]): DashboardScan[] {
  return shown.slice(0, CHART_LIMIT).reverse();
}

/**
 * The score range the chart shows: the data with at least 5 points of room above and below, on
 * whole tens, with an even span so the middle line is a whole ten too (49 to 71 shows 40 to 80,
 * as in the design). Never below 0 or above 100.
 */
export function chartRange(scores: number[]): { low: number; high: number } {
  const min = Math.min(...scores);
  const max = Math.max(...scores);
  let low = Math.max(0, Math.floor((min - 5) / 10) * 10);
  let high = Math.min(100, Math.ceil((max + 5) / 10) * 10);
  if ((high - low) % 20 !== 0) {
    if (high + 10 <= 100) high += 10;
    else low -= 10;
  }
  return { low, high };
}

export type ChartPoint = { x: number; y: number };

/**
 * Each scan's place as fractions of the plot: x evenly by order (one scan sits in the middle), y
 * from the top.
 */
export function chartPoints(scores: number[]): ChartPoint[] {
  const { low, high } = chartRange(scores);
  const last = scores.length - 1;
  return scores.map((score, index) => ({
    x: last === 0 ? 0.5 : index / last,
    y: 1 - (score - low) / (high - low),
  }));
}

/**
 * When each dot appears while the line draws: the share of the line's length up to it, so the
 * line reaches a dot as it appears. The first is 0 and the latest is 1 (it appears last).
 */
export function dotDelays(points: ChartPoint[], width: number, height: number): number[] {
  const lengths = points.map((point, index) => {
    const before = points[index - 1];
    if (before === undefined) return 0;
    return Math.hypot((point.x - before.x) * width, (point.y - before.y) * height);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let sum = 0;
  return lengths.map((length) => {
    sum += length;
    return total === 0 ? 1 : sum / total;
  });
}

/**
 * Which dates to show under the dots so they never overlap: all when they fit, otherwise every
 * step-th counted back from the latest, which is always shown.
 */
export function labelIndexes(count: number, fits: number): number[] {
  if (count <= fits) return Array.from({ length: count }, (_, index) => index);
  if (fits <= 1) return [count - 1];
  const step = Math.ceil((count - 1) / (fits - 1));
  const shown: number[] = [];
  for (let index = count - 1; index >= 0; index -= step) shown.unshift(index);
  return shown;
}

/** The latest dot's colour: green from 75, amber below, never red (as on the results pages). */
export function latestTone(score: number): "strong" | "flagged" {
  return scoreTone(score);
}

/** For screen readers: the number of scans and the first and latest scores. */
export function chartSummary(points: DashboardScan[]): string {
  const text = getContent("app/history").trend.summary;
  const first = points[0];
  const latest = points[points.length - 1];
  if (first === undefined || latest === undefined) return "";
  return points.length === 1
    ? fillPlaceholders(text.one, { latest: latest.score })
    : fillPlaceholders(text.other, {
        count: points.length,
        first: first.score,
        latest: latest.score,
      });
}

// ---- List ------------------------------------------------------------------------------------

export function scanTypeName(scan: DashboardScan): string {
  return getContent("app/history").list.types[scan.scan_type];
}
