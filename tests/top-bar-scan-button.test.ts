import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ScanCvButton } from "../components/app/AppTopBar";
import { DashboardScreen, DashboardTopBar } from "../components/dashboard/DashboardScreen";
import { HistoryScreen } from "../components/history/HistoryScreen";
import type { AuthUser, DashboardResponse, HistoryResponse } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { showsTopBarScan as dashboardShows } from "../lib/dashboard";
import { showsTopBarScan as historyShows } from "../lib/history";

// The top bar's small "Scan a CV" on the Dashboard (F1) and History (F2). Hidden when there are
// no scans (the No scans yet card has its own Scan my CV) and while loading; shown once the
// answer has scans. It came back once when a branch was cut before the fix, so this guards
// both the rule and that each screen goes through it.

const ROOT = join(__dirname, "..");
const SCAN_CV = getContent("shared/account-menu").topBar.scanCv;

const user: AuthUser = {
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
  subscription_status: "free",
  subscription_plan: null,
  subscription_expires_at: null,
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
  created_at: "2026-10-01T00:00:00.000Z",
};

const scan = {
  scan_session_id: null,
  scan_type: "general" as const,
  score: 64,
  scanned_at: "2026-11-12T10:00:00.000Z",
};

const newUser: DashboardResponse = {
  latest_score: null,
  recent_scans: [],
  plan: { tier: "free", plan_name: null, renews_at: null },
  usage: {
    general: { used: 0, limit: 5, remaining: 5 },
    job_specific: { used: 0, limit: 1, remaining: 1 },
    reset_at: "2026-11-30T23:00:00.000Z",
    pause_until: null,
    fair_use_applies: false,
  },
  autofix_trial_used: false,
  career_level: "entry",
};
const withScans: DashboardResponse = {
  ...newUser,
  latest_score: { scan_type: "general", score: 64, scanned_at: scan.scanned_at, change: null },
  recent_scans: [scan],
};
const noHistory: HistoryResponse = { scans: [], change: null, pro_ended: false, saved_until: null };
const someHistory: HistoryResponse = { ...noHistory, scans: [scan] };

describe("the top bar's Scan a CV button", () => {
  it("is hidden with no scans and while loading, shown with scans, on Dashboard and History", () => {
    // Dashboard: New user and loading hide it; a user with scans sees it.
    expect(dashboardShows({ kind: "ready", user, dashboard: newUser })).toBe(false);
    expect(dashboardShows({ kind: "checking" })).toBe(false);
    expect(dashboardShows({ kind: "loading" })).toBe(false);
    expect(dashboardShows({ kind: "ready", user, dashboard: withScans })).toBe(true);
    const bar = (dashboard: DashboardResponse) =>
      renderToStaticMarkup(
        createElement(DashboardTopBar, { view: { kind: "ready", user, dashboard } }),
      );
    expect(bar(newUser)).not.toContain(SCAN_CV);
    expect(bar(withScans)).toContain(SCAN_CV);

    // History: hidden only in its no scans state (and while loading).
    expect(historyShows({ kind: "ready", user, history: noHistory })).toBe(false);
    expect(historyShows({ kind: "loading" })).toBe(false);
    expect(historyShows({ kind: "ready", user, history: someHistory })).toBe(true);

    // Neither screen shows it in its first render (the server's HTML, before the answer).
    for (const screen of [DashboardScreen, HistoryScreen]) {
      expect(renderToStaticMarkup(createElement(screen))).not.toContain(SCAN_CV);
    }

    // Each screen adds the button only through its own rule, never unconditionally.
    for (const file of [
      join(ROOT, "components", "dashboard", "DashboardScreen.tsx"),
      join(ROOT, "components", "history", "HistoryScreen.tsx"),
    ]) {
      const uses = readFileSync(file, "utf8").match(/^.*<ScanCvButton[ />].*$/gm) ?? [];
      expect(uses, file).toHaveLength(1);
      expect(uses[0], file).toMatch(
        /beforeAccount=\{showsTopBarScan\(view\) \? <ScanCvButton( variant="\w+")? \/> : null\}/,
      );
    }
  });

  // Secondary where the page has its own main button (Profile's Save, History), so the two never
  // compete; primary on the Dashboard.
  it("is secondary on /profile and /history and primary on /dashboard", () => {
    const variant = (html: string) => /data-variant="(\w+)"/.exec(html)?.[1];
    expect(variant(renderToStaticMarkup(createElement(ScanCvButton)))).toBe("primary");
    const secondary = renderToStaticMarkup(createElement(ScanCvButton, { variant: "secondary" }));
    expect(variant(secondary)).toBe("secondary");
    expect(secondary).toMatch(/class="[^"]*scanCvSecondary/);

    const dashboard = renderToStaticMarkup(
      createElement(DashboardTopBar, { view: { kind: "ready", user, dashboard: withScans } }),
    );
    expect(variant(dashboard)).toBe("primary");
    expect(dashboard).not.toContain("scanCvSecondary");

    for (const page of [
      join(ROOT, "components", "profile", "ProfileScreen.tsx"),
      join(ROOT, "components", "history", "HistoryScreen.tsx"),
    ]) {
      const uses = readFileSync(page, "utf8").match(/<ScanCvButton[^>]*\/>/g) ?? [];
      expect(uses, page).toEqual(['<ScanCvButton variant="secondary" />']);
    }
  });
});
