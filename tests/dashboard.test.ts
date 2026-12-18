import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "../app/dashboard/page";
import {
  DashboardCards,
  DashboardRenewalBanner,
  DashboardScreen,
  DashboardTopBar,
} from "../components/dashboard/DashboardScreen";
import type { AuthUser, DashboardResponse } from "../lib/api/shared";
import { AFTER_AUTH_PATH, AFTER_SIGNUP_PATH } from "../lib/auth/forms";
import { getContent } from "../lib/content";
import {
  changeLabel,
  dashboardLoad,
  dashboardState,
  nearlyOut,
  openDashboard,
  planName,
  renewsLine,
  ringTone,
  showsTopBarScan,
  type DashboardView,
} from "../lib/dashboard";
import { pathAfterLogin, readWaitingScan, saveWaitingScan } from "../lib/scan/waiting-scan";

// F1 Dashboard (Build Plan Phase 5, PRD Section 15).

const text = getContent("app/dashboard");
const ROOT = join(__dirname, "..");
const html = (markup: string) => markup.replaceAll("&#x27;", "'");
const CHEVRON = "m9 18 6-6-6-6";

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
  created_at: "2026-11-01T00:00:00.000Z",
};

const free: DashboardResponse = {
  latest_score: {
    scan_type: "general",
    score: 64,
    scanned_at: "2026-11-12T10:00:00.000Z",
    change: 6,
  },
  recent_scans: [
    {
      scan_session_id: null,
      scan_type: "general",
      score: 64,
      scanned_at: "2026-11-12T10:00:00.000Z",
    },
    {
      scan_session_id: null,
      scan_type: "general",
      score: 58,
      scanned_at: "2026-11-02T10:00:00.000Z",
    },
    {
      scan_session_id: null,
      scan_type: "smart_target",
      score: 71,
      scanned_at: "2026-10-28T10:00:00.000Z",
    },
  ],
  plan: { tier: "free", plan_name: null, renews_at: null },
  usage: {
    general: { used: 2, limit: 5, remaining: 3 },
    job_specific: { used: 0, limit: 1, remaining: 1 },
    reset_at: "2026-11-30T23:00:00.000Z",
    pause_until: null,
    fair_use_applies: false,
  },
  autofix_trial_used: false,
  career_level: "entry",
};

const pro: DashboardResponse = {
  ...free,
  recent_scans: free.recent_scans.map((scan, index) => ({
    ...scan,
    scan_session_id: `s${index}`,
  })),
  plan: { tier: "pro", plan_name: "monthly", renews_at: "2026-12-10T10:00:00.000Z" },
  usage: {
    general: { used: 9, limit: null, remaining: null },
    job_specific: { used: 2, limit: null, remaining: null },
    reset_at: "2026-11-30T23:00:00.000Z",
    pause_until: null,
    fair_use_applies: true,
  },
};

const newUser: DashboardResponse = {
  ...free,
  latest_score: null,
  recent_scans: [],
  usage: { ...free.usage, general: { used: 0, limit: 5, remaining: 5 } },
};

const cards = (dashboard: DashboardResponse) =>
  html(renderToStaticMarkup(createElement(DashboardCards, { dashboard })));

describe("the three states", () => {
  it("Free: score, scans left, trial, recent scans, career level and the PRO band", () => {
    expect(dashboardState(free)).toBe("free");
    const page = cards(free);
    for (const label of [
      text.latestScore.label,
      text.scansLeft.label,
      text.autofixTrial.label,
      text.recentScans.label,
      text.careerLevel.label,
    ])
      expect(page).toContain(`>${label}</h2>`);
    expect(page).toContain(">3 of 5 left<");
    expect(page).toContain(">1 of 1 left<");
    expect(page).toContain(text.autofixTrial.notUsed);
    expect(page).toContain(`>${text.proBand.title}</h2>`);
    expect(page).toContain(">Entry level<");
    expect(page).toMatch(/<a[^>]*href="\/profile"[^>]*>Edit<\/a>/);
    expect(page).not.toContain(text.plan.label);
    // Every Get PRO opens B7, whose See PRO plans goes to the plan picker (Build Plan Phase 7).
    expect(page.match(/<button[^>]*aria-haspopup="dialog"[^>]*>Get PRO<\/button>/g)).toHaveLength(
      2,
    );
    expect(page).not.toMatch(/<button[^>]*disabled=""[^>]*>Get PRO<\/button>/);
  });

  it("PRO: plan and usage, chevron rows, no upgrade note and no PRO band", () => {
    expect(dashboardState(pro)).toBe("pro");
    const page = cards(pro);
    expect(page).toContain(`>${text.plan.label}</h2>`);
    expect(page).toContain(">PRO Monthly<");
    expect(page).toContain(">Renews on 10 Dec 2026<");
    expect(page).toContain(`>${text.usage.unlimited}<`);
    expect(page).toContain(`>${text.usage.fairUse}<`);
    expect(page.match(new RegExp(CHEVRON, "g"))).toHaveLength(3);
    expect(page).not.toContain(text.recentScans.upgrade);
    expect(page).not.toContain(text.proBand.title);
    expect(page).not.toContain(text.scansLeft.label);
    // Each row opens its saved copy (F4), by the id the server sent.
    const rows = page.match(/<a[^>]*href="\/history\/[^"]*"/g) ?? [];
    expect(rows).toHaveLength(3);
    expect(rows.map((row) => /href="([^"]*)"/.exec(row)?.[1])).toEqual([
      "/history/s0",
      "/history/s1",
      "/history/s2",
    ]);
  });

  it("New user: No scans yet, Scans left, trial and the band; no score, rows or career", () => {
    expect(dashboardState(newUser)).toBe("newUser");
    const page = cards(newUser);
    expect(page).toContain(`>${text.newUser.title}</h2>`);
    expect(page).toMatch(/<a[^>]*href="\/upload"[^>]*>Scan my CV<\/a>/);
    expect(page).toContain(">5 of 5 left<");
    expect(page).toContain(`>${text.autofixTrial.label}</h2>`);
    expect(page).toContain(`>${text.proBand.title}</h2>`);
    for (const absent of [text.latestScore.label, text.recentScans.label, text.careerLevel.label])
      expect(page).not.toContain(absent);
  });
});

describe("latest score", () => {
  it("the change line is hidden with only one scan", () => {
    expect(changeLabel(null)).toBeUndefined();
    const one = cards({ ...free, latest_score: { ...free.latest_score!, change: null } });
    expect(one).not.toContain(text.latestScore.since);
    expect(cards(free)).toContain(">+6 points<");
    expect(changeLabel(-1)).toBe("-1 point");
    expect(changeLabel(0)).toBe("No change");
  });

  it("the ring is amber below 75 and green from 75, never red", () => {
    expect(ringTone(74)).toBe("flagged");
    expect(ringTone(75)).toBe("strong");
    expect(cards(free)).toContain('data-tone="flagged"');
    const strong = cards({ ...free, latest_score: { ...free.latest_score!, score: 75 } });
    expect(strong).toContain('data-tone="strong"');
    const css = readFileSync(join(ROOT, "components", "dashboard", "dashboard.module.css"), "utf8");
    expect(css).toMatch(/\.ring \{\s+--ring-color: var\(--color-warning\);/);
    expect(css).toMatch(/\.ringStrong \{\s+--ring-color: var\(--color-success\);/);
    expect(css).not.toContain("--color-error");
  });
});

describe("your plan while billing is not built", () => {
  it("no plan name shows just PRO, and no date shows no line at all", () => {
    const plan = { tier: "pro" as const, plan_name: null, renews_at: null };
    expect(planName(plan)).toBe("PRO");
    expect(renewsLine(plan)).toBeUndefined();
    const page = cards({ ...pro, plan });
    expect(page).toMatch(
      /aria-label="Your plan"><h2[^>]*>Your plan<\/h2><p[^>]*>PRO<\/p><\/section>/,
    );
    expect(page).not.toContain("Renews on");
  });
});

describe("nearly out of scans", () => {
  it("shows the reset line and Get PRO under a row with 1 or 0 left, never red", () => {
    expect(nearlyOut({ used: 4, limit: 5, remaining: 1 })).toBe(true);
    expect(nearlyOut({ used: 5, limit: 5, remaining: 0 })).toBe(true);
    expect(nearlyOut({ used: 3, limit: 5, remaining: 2 })).toBe(false);
    // A fresh 1 of 1 Job-specific is not nearly out (the Free and New user frames).
    expect(nearlyOut({ used: 0, limit: 1, remaining: 1 })).toBe(false);
    expect(nearlyOut({ used: 1, limit: 1, remaining: 0 })).toBe(true);
    expect(nearlyOut({ used: 9, limit: null, remaining: null })).toBe(false);
    const page = cards({
      ...free,
      usage: { ...free.usage, general: { used: 4, limit: 5, remaining: 1 } },
    });
    expect(page).toContain("Resets on 1 Dec.");
    expect(page.match(/Resets on/g)).toHaveLength(1);
    expect(cards(free)).not.toContain("Resets on");
    const css = readFileSync(join(ROOT, "components", "dashboard", "dashboard.module.css"), "utf8");
    expect(css).toMatch(/\.nearlyOut \{[^}]*color: var\(--color-on-surface-variant\);/);
  });
});

describe("recent scans", () => {
  it("Free rows have no chevron and no link, with the upgrade note", () => {
    const page = cards(free);
    expect(page).not.toContain(CHEVRON);
    expect(page).not.toMatch(/<li[^>]*>(?:(?!<\/li>).)*<a /);
    expect(page).toContain(text.recentScans.upgrade);
    expect(page).toContain(">12 Nov<");
    expect(page).toContain(">Job-specific<");
  });

  it("a row opens Historical Review only with the id the server sent (F4)", () => {
    // No id (an ended plan, or the content no longer kept): nothing opens, even on PRO.
    const noIds = cards({ ...pro, recent_scans: free.recent_scans });
    expect(noIds).not.toMatch(/href="\/history\//);
    expect(cards(free)).not.toMatch(/href="\/history\//);
    expect(cards(pro).match(/href="\/history\/s\d"/g)).toHaveLength(3);
  });
});

describe("route and log in", () => {
  it("only a real signed-out answer goes to log in; a failure shows a retry", () => {
    const ok = { kind: "ok" as const, data: { user } };
    const dash = { kind: "ok" as const, data: free };
    expect(dashboardLoad(ok, dash)).toEqual({ kind: "ready", user, dashboard: free });
    expect(dashboardLoad({ kind: "error", code: "not_signed_in" }, dash)).toEqual({
      kind: "signedOut",
    });
    expect(dashboardLoad(ok, { kind: "network" })).toEqual({ kind: "failed" });
    expect(dashboardLoad(ok, { kind: "error", code: "internal_error" })).toEqual({
      kind: "failed",
    });
    // Before the waiting-scan check, the server's HTML shows nothing of the Dashboard.
    const page = html(renderToStaticMarkup(createElement(DashboardScreen)));
    expect(page).not.toContain(text.headline);
    expect(page).not.toContain(text.loading);
    expect(page).not.toContain(text.latestScore.label);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });

  it("log in with no scan waiting lands on the Dashboard; sign-up still goes to upload", () => {
    expect(AFTER_AUTH_PATH).toBe("/dashboard");
    expect(pathAfterLogin(new Date(), undefined)).toBe("/dashboard");
    expect(AFTER_SIGNUP_PATH).toBe("/upload");
    const login = readFileSync(join(ROOT, "components", "auth", "LoginForm.tsx"), "utf8");
    expect(login).toContain("window.location.assign(pathAfterLogin())");
  });
});

describe("a guest scan waiting after Google sign-in", () => {
  function memoryStorage(): Storage {
    const items = new Map<string, string>();
    return {
      get length() {
        return items.size;
      },
      clear: () => items.clear(),
      getItem: (key) => items.get(key) ?? null,
      key: (index) => [...items.keys()][index] ?? null,
      removeItem: (key) => {
        items.delete(key);
      },
      setItem: (key, value) => {
        items.set(key, value);
      },
    };
  }

  const steps = (storage: Storage) => ({
    storage,
    now: new Date("2026-11-12T10:00:00.000Z"),
    forward: vi.fn<(path: string) => void>(),
    onLoading: vi.fn<() => void>(),
    fetchMe: vi.fn(() => Promise.resolve({ kind: "ok" as const, data: { user } })),
    fetchDashboard: vi.fn(() => Promise.resolve({ kind: "ok" as const, data: free })),
  });

  it("forwards to the upload page to claim it, with no API call and no Dashboard", async () => {
    const storage = memoryStorage();
    saveWaitingScan(
      { scanSessionId: "s1", guestToken: "t1", expiresAt: "2026-11-12T10:20:00.000Z" },
      storage,
    );
    const run = steps(storage);
    expect(await openDashboard(run)).toEqual({ kind: "forwarded" });
    expect(run.forward).toHaveBeenCalledExactlyOnceWith("/upload");
    expect(run.onLoading).not.toHaveBeenCalled();
    expect(run.fetchMe).not.toHaveBeenCalled();
    expect(run.fetchDashboard).not.toHaveBeenCalled();
    // Left in place: the upload page claims it.
    expect(readWaitingScan(run.now, storage)).toBeDefined();
  });

  it("with no scan waiting, or only an expired one, stays and loads the Dashboard", async () => {
    const none = steps(memoryStorage());
    expect(await openDashboard(none)).toEqual({ kind: "ready", user, dashboard: free });
    expect(none.forward).not.toHaveBeenCalled();
    expect(none.onLoading).toHaveBeenCalledOnce();
    expect(none.fetchMe).toHaveBeenCalledOnce();
    expect(none.fetchDashboard).toHaveBeenCalledOnce();

    const storage = memoryStorage();
    saveWaitingScan(
      { scanSessionId: "s1", guestToken: "t1", expiresAt: "2026-11-12T09:59:00.000Z" },
      storage,
    );
    const expired = steps(storage);
    expect((await openDashboard(expired)).kind).toBe("ready");
    expect(expired.forward).not.toHaveBeenCalled();
  });
});

describe("the top bar's Scan a CV button", () => {
  const scanCv = getContent("shared/account-menu").topBar.scanCv;
  const topBar = (view: DashboardView) =>
    html(renderToStaticMarkup(createElement(DashboardTopBar, { view })));
  const button = new RegExp(`<a[^>]*href="/upload"[^>]*>${scanCv}</a>`);

  it("is hidden for a user with no scans; the No scans yet card has Scan my CV", () => {
    const view: DashboardView = { kind: "ready", user, dashboard: newUser };
    expect(showsTopBarScan(view)).toBe(false);
    expect(topBar(view)).not.toContain(scanCv);
    // The avatar stays.
    expect(topBar(view)).toContain('aria-haspopup="menu"');
    expect(cards(newUser).match(/href="\/upload"/g)).toHaveLength(1);
  });

  it("is shown for a user with scans, Free or PRO", () => {
    for (const dashboard of [free, pro]) {
      const view: DashboardView = { kind: "ready", user, dashboard };
      expect(showsTopBarScan(view)).toBe(true);
      expect(topBar(view)).toMatch(button);
    }
  });

  it("is not shown while checking, loading or after a failure", () => {
    for (const view of [
      { kind: "checking" },
      { kind: "loading" },
      { kind: "failed" },
    ] satisfies DashboardView[]) {
      expect(showsTopBarScan(view)).toBe(false);
      expect(topBar(view)).not.toContain(scanCv);
    }
    // The first render (the server's HTML) has no button either.
    expect(html(renderToStaticMarkup(createElement(DashboardScreen)))).not.toContain(scanCv);
  });
});

describe("E9 on the dashboard", () => {
  const renewal = getContent("app/plan-banners").renewal;
  const banner = (view: DashboardView) =>
    html(renderToStaticMarkup(createElement(DashboardRenewalBanner, { view })));
  const dollar: AuthUser = {
    ...user,
    subscription_status: "pro",
    subscription_plan: "monthly",
    subscription_expires_at: "2026-12-20T10:00:00.000Z",
    auto_renew: true,
  };

  it("shows when the session says a dollar renewal failed, with no Update card button", () => {
    const page = banner({
      kind: "ready",
      user: { ...dollar, renewal_failed: true },
      dashboard: pro,
    });
    expect(page).toContain('data-banner="renewal"');
    expect(page).toContain(renewal.title);
    expect(page).toContain(renewal.body);
    expect(page).not.toContain("<button");
    expect(page).not.toContain("href=");
  });

  it("does not show without a failed renewal, with renewal off, after PRO ends, or before the answer", () => {
    expect(banner({ kind: "ready", user: dollar, dashboard: pro })).toBe("");
    const failed = { ...dollar, renewal_failed: true };
    expect(banner({ kind: "ready", user: { ...failed, auto_renew: false }, dashboard: pro })).toBe(
      "",
    );
    expect(
      banner({ kind: "ready", user: { ...failed, subscription_status: "grace" }, dashboard: free }),
    ).toBe("");
    expect(banner({ kind: "loading" })).toBe("");
    expect(banner({ kind: "checking" })).toBe("");
  });
});
