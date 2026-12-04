import { apiRequest, type ApiResult } from "./api/client";
import {
  DashboardResponse,
  type AuthUser,
  type DashboardScan,
  type MeResponse,
  type UsageAllowance,
} from "./api/shared";
import { fillPlaceholders, getContent } from "./content";
import { scoreTone } from "./scan/result";
import { UPLOAD_PATH } from "./scan/upload";
import { readWaitingScan } from "./scan/waiting-scan";

// F1 Dashboard (Build Plan Phase 5, PRD Section 15): the rules behind the page, kept apart from
// the screen so they can be tested without a browser. Every number, plan and row comes from
// GET /api/dashboard as it is; nothing locked is worked out here (PRD Section 19, FR-18).

export const DASHBOARD_PATH = "/dashboard";

/** GET /api/dashboard: the whole page in one answer (AGENTS.md section 5). */
export function fetchDashboard(fetchFn?: typeof fetch): Promise<ApiResult<DashboardResponse>> {
  return apiRequest({
    method: "GET",
    path: "/api/dashboard",
    response: DashboardResponse,
    fetchFn,
  });
}

export type DashboardLoad =
  | { kind: "ready"; user: AuthUser; dashboard: DashboardResponse }
  | { kind: "signedOut" }
  | { kind: "failed" };

/**
 * The page needs the person (for the avatar menu) and the dashboard. Only a real "not signed in"
 * answer sends them to log in; a network or server failure shows a retry, so a bad connection
 * never looks like being signed out.
 */
export function dashboardLoad(
  me: ApiResult<MeResponse>,
  dashboard: ApiResult<DashboardResponse>,
): DashboardLoad {
  const signedOut = (result: ApiResult<unknown>) =>
    result.kind === "error" && result.code === "not_signed_in";
  if (signedOut(me) || signedOut(dashboard)) return { kind: "signedOut" };
  if (me.kind === "ok" && dashboard.kind === "ok") {
    return { kind: "ready", user: me.data.user, dashboard: dashboard.data };
  }
  return { kind: "failed" };
}

/**
 * What the page does on load. After a Google sign-in the API sends the browser here; when a
 * guest scan from before sign-in is waiting in this tab, go on to /upload to claim it, as an
 * email log in does (pathAfterLogin). That check only reads this tab through readWaitingScan,
 * before any request, so a forwarded visit makes no API call and never shows the Dashboard.
 */
export async function openDashboard(steps: {
  forward: (path: string) => void;
  /** No scan waiting: the requests are about to start. */
  onLoading: () => void;
  fetchMe: () => Promise<ApiResult<MeResponse>>;
  fetchDashboard: () => Promise<ApiResult<DashboardResponse>>;
  storage?: Storage;
  now?: Date;
}): Promise<DashboardLoad | { kind: "forwarded" }> {
  if (readWaitingScan(steps.now, steps.storage) !== undefined) {
    steps.forward(UPLOAD_PATH);
    return { kind: "forwarded" };
  }
  steps.onLoading();
  const [me, dashboard] = await Promise.all([steps.fetchMe(), steps.fetchDashboard()]);
  return dashboardLoad(me, dashboard);
}

/** What the page shows: before the waiting-scan check, while loading, or the loaded answer. */
export type DashboardView = DashboardLoad | { kind: "checking" } | { kind: "loading" };

/**
 * The top bar's small "Scan a CV" button: only once the answer has arrived and shows at least
 * one scan. New user already has "Scan my CV" in its No scans yet card, so one is enough, and
 * nothing is shown while checking or loading, so the button never flashes.
 */
export function showsTopBarScan(view: DashboardView): boolean {
  return view.kind === "ready" && dashboardState(view.dashboard) !== "newUser";
}

/** The three F1 states: New user (no scored scan yet), Free and PRO. */
export type DashboardState = "newUser" | "free" | "pro";

export function dashboardState(dashboard: DashboardResponse): DashboardState {
  if (dashboard.plan.tier === "pro") return "pro";
  return dashboard.latest_score === null ? "newUser" : "free";
}

// ---- Latest score ----------------------------------------------------------------------------

/** The ring's colour: green from 75, amber below (never red), as on the results pages. */
export function ringTone(score: number): "strong" | "flagged" {
  return scoreTone(score);
}

/**
 * "+6 points", "-1 point" or "No change". Undefined when there is no earlier scan of the same
 * kind (the server sends null), so the line is not shown with only one scan.
 */
export function changeLabel(change: number | null): string | undefined {
  if (change === null) return undefined;
  const text = getContent("app/dashboard").latestScore.change;
  if (change === 0) return text.same;
  const forms = change > 0 ? text.up : text.down;
  const count = Math.abs(change);
  return fillPlaceholders(count === 1 ? forms.one : forms.other, { count });
}

// ---- Scans left (Free) -----------------------------------------------------------------------

/** "3 of 5 left"; undefined on PRO, where there is no monthly counter. */
export function scansLeftLabel(allowance: UsageAllowance): string | undefined {
  if (allowance.limit === null || allowance.remaining === null) return undefined;
  return fillPlaceholders(getContent("app/dashboard").scansLeft.left, {
    remaining: allowance.remaining,
    limit: allowance.limit,
  });
}

/**
 * Nearly out: 1 or 0 left of an allowance that has been used. A fresh "1 of 1 left" Job-specific
 * allowance is not nearly out (F1 Free and New user frames show it with no line).
 */
export function nearlyOut(allowance: UsageAllowance): boolean {
  const { limit, remaining } = allowance;
  if (limit === null || remaining === null) return false;
  return remaining <= 1 && remaining < limit;
}

/** "Resets on 1 Jan." The month resets in Lagos time (SRS Section 7). */
export function resetLine(resetAt: string): string {
  return fillPlaceholders(getContent("app/dashboard").scansLeft.nearlyOut, {
    date: dayMonth(resetAt),
  });
}

// ---- Your plan (PRO) -------------------------------------------------------------------------

/**
 * The plan's name, or just "PRO" while billing is not built and the server sends no name
 * (Build Plan Phase 7).
 */
export function planName(plan: DashboardResponse["plan"]): string {
  const text = getContent("app/dashboard").plan;
  return plan.plan_name === null ? text.pro : text.names[plan.plan_name];
}

/** "Renews on 10 Dec 2026", or undefined with no date, so no empty line is shown. */
export function renewsLine(plan: DashboardResponse["plan"]): string | undefined {
  if (plan.renews_at === null) return undefined;
  return fillPlaceholders(getContent("app/dashboard").plan.renewsOn, {
    date: dayMonthYear(plan.renews_at),
  });
}

// ---- Recent scans ----------------------------------------------------------------------------

export function scanTypeLabel(scan: DashboardScan): string {
  return getContent("app/dashboard").recentScans.types[scan.scan_type];
}

/** "12 Nov", in Lagos time like every other date the server counts (SRS Section 7). */
export function dayMonth(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}

/** "10 Dec 2026". */
export function dayMonthYear(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(new Date(iso));
}
