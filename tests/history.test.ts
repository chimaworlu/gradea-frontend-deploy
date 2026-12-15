import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/history/page";
import { HistoryCards, HistoryScreen } from "../components/history/HistoryScreen";
import { TrendChartView } from "../components/history/TrendChart";
import type { AuthUser, DashboardScan, HistoryResponse } from "../lib/api/shared";
import { getContent } from "../lib/content";
import {
  CHART_LIMIT,
  HISTORY_PAGE_SIZE,
  changeLine,
  chartPoints,
  chartRange,
  chartScans,
  dotDelays,
  filterScans,
  historyLoad,
  historyVersion,
  labelIndexes,
  showsTopBarScan,
  type HistoryFilter,
} from "../lib/history";

// F2 History (Build Plan Phase 5, PRD Section 15, FR-18, FR-19).

const text = getContent("app/history");
const ROOT = join(__dirname, "..");
const html = (markup: string) => markup.replaceAll("&#x27;", "'");
const CHEVRON = "m9 18 6-6-6-6";
const LOCK = "M7 11V7a5 5 0 0 1 10 0v4";
const CSS = readFileSync(join(ROOT, "components", "history", "history.module.css"), "utf8");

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

/** The design's five scans, newest first, as Free rows (no ids). */
const rows: DashboardScan[] = [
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
  {
    scan_session_id: null,
    scan_type: "general",
    score: 53,
    scanned_at: "2026-10-21T10:00:00.000Z",
  },
  {
    scan_session_id: null,
    scan_type: "general",
    score: 49,
    scanned_at: "2026-10-14T10:00:00.000Z",
  },
];

const free: HistoryResponse = {
  scans: rows,
  change: 6,
  pro_ended: false,
  saved_until: "2027-11-12T10:00:00.000Z",
};
const pro: HistoryResponse = {
  ...free,
  scans: rows.map((scan, index) => ({ ...scan, scan_session_id: `s${index}` })),
};
const ended: HistoryResponse = { ...free, pro_ended: true };
const empty: HistoryResponse = { scans: [], change: null, pro_ended: false, saved_until: null };

const cards = (
  history: HistoryResponse,
  options: { filter?: HistoryFilter; count?: number; animate?: boolean } = {},
) =>
  html(
    renderToStaticMarkup(
      createElement(HistoryCards, {
        history,
        filter: options.filter ?? "all",
        count: options.count ?? HISTORY_PAGE_SIZE,
        animate: options.animate ?? false,
      }),
    ),
  );

const listRows = (page: string) => page.match(/<li /g)?.length ?? 0;
const dots = (page: string) => page.match(/<circle /g)?.length ?? 0;

describe("the versions", () => {
  it("PRO: every row has a chevron and opens its saved copy (F4); no note and no banner", () => {
    expect(historyVersion(pro)).toBe("pro");
    const page = cards(pro);
    expect(page.match(new RegExp(CHEVRON, "g"))).toHaveLength(5);
    // Each row is a link to Historical Review, by the id the server sent, and nothing else is.
    const links = page.match(/<a [^>]*>/g) ?? [];
    expect(links.map((link) => /href="([^"]*)"/.exec(link)?.[1])).toEqual([
      "/history/s0",
      "/history/s1",
      "/history/s2",
      "/history/s3",
      "/history/s4",
    ]);
    expect(page).not.toContain(text.list.upgrade);
    expect(page).not.toContain(text.ended.title);
    expect(page).toContain(">12 Nov 2026<");
    expect(page).toContain(">Job-specific<");
  });

  it("Free: no chevrons and no links to scans, with the upgrade note and Get PRO going to E1", () => {
    expect(historyVersion(free)).toBe("free");
    const page = cards(free);
    expect(page).not.toContain(CHEVRON);
    expect(page).not.toContain(LOCK);
    // The one link is Get PRO, to the plan picker; no row opens a scan.
    expect(page.match(/<a [^>]*>/g)).toEqual([
      expect.stringMatching(/class="[^"]*textLink[^"]*" href="\/billing\/plans"/),
    ]);
    expect(page).toContain(text.list.upgrade);
    expect(page).toMatch(/href="\/billing\/plans">Get PRO<\/a>/);
    expect(page).not.toContain("disabled");
  });

  it("PRO ended, only when the server says so: the banner and muted, locked rows", () => {
    expect(historyVersion(ended)).toBe("ended");
    const page = cards(ended);
    expect(page).toContain(`>${text.ended.title}</h2>`);
    expect(page).toContain(
      "Your past results are saved until 12 Nov 2027. Get PRO again to open them.",
    );
    expect(page).toMatch(/<a class="[^"]*primary[^"]*" href="\/billing\/plans">Get PRO again<\/a>/);
    expect(page.match(/<li class="[^"]*rowLocked/g)).toHaveLength(5);
    expect(page.match(new RegExp(LOCK, "g"))).toHaveLength(6);
    expect(page.match(new RegExp(`>${text.list.locked}<`, "g"))).toHaveLength(5);
    expect(page).not.toContain(CHEVRON);
    expect(page).not.toContain(text.list.upgrade);
    expect(CSS).toMatch(
      /\.rowLocked \.rowDate,\s+\.rowLocked \.rowScore,\s+\.rowLocked \.rowIcon \{\s+color: var\(--color-on-surface-variant\);/,
    );
    // Without the flag the same rows are plain Free rows, never locked.
    expect(cards(free)).not.toContain("rowLocked");
  });

  it("no scans: the Dashboard's No scans yet card, and no top bar Scan a CV", () => {
    expect(historyVersion(empty)).toBe("empty");
    const page = cards(empty);
    expect(page).toMatch(/<a[^>]*href="\/upload"[^>]*>Scan my CV<\/a>/);
    expect(page).not.toContain(text.trend.title);
    expect(showsTopBarScan({ kind: "ready", user, history: empty })).toBe(false);
    expect(showsTopBarScan({ kind: "ready", user, history: free })).toBe(true);
    expect(showsTopBarScan({ kind: "loading" })).toBe(false);
  });
});

describe("the change line", () => {
  it("comes from the two newest scans shown and is hidden with fewer than two", () => {
    expect(changeLine(rows)).toBe("+6 points since your last scan");
    expect(cards(free)).toContain(">+6 points since your last scan<");
    // Job-specific has one scan: no line.
    expect(changeLine(filterScans(rows, "job_specific"))).toBeUndefined();
    expect(cards(free, { filter: "job_specific" })).not.toContain("since your last scan");
    expect(changeLine([])).toBeUndefined();
  });

  // Same kind only, as on the Dashboard: never General against Job-specific.
  const job = (score: number, day: number): DashboardScan => ({
    scan_session_id: null,
    scan_type: "smart_target",
    score,
    scanned_at: `2026-11-${String(day).padStart(2, "0")}T10:00:00.000Z`,
  });

  it("in All, a latest Job-specific scan is compared with the previous Job-specific one", () => {
    // Newest first: Job-specific 80, then the design's rows (General 64, 58, Job-specific 71, ...).
    const mixed = [job(80, 20), ...rows];
    expect(changeLine(mixed)).toBe("+9 points since your last scan");
    expect(cards({ ...free, scans: mixed })).toContain(">+9 points since your last scan<");
  });

  it("in All, the line is hidden when there is no earlier scan of the latest's kind", () => {
    // The only Job-specific scan is the newest: General scans below it are not compared.
    const onlyJob = [job(80, 20), ...rows.filter((scan) => scan.scan_type === "general")];
    expect(changeLine(onlyJob)).toBeUndefined();
    expect(cards({ ...free, scans: onlyJob })).not.toContain("since your last scan");
    // The same the other way round: a newest General with only Job-specific below it.
    const onlyGeneral = [{ ...job(64, 20), scan_type: "general" as const }, job(71, 1), job(60, 1)];
    expect(changeLine(onlyGeneral)).toBeUndefined();
  });

  it("a mixed history never compares General with Job-specific", () => {
    // Alternating kinds: each newest scan meets the other kind first, then its own.
    const alternating = [job(90, 20), ...rows.slice(0, 1), job(50, 1), ...rows.slice(1)];
    // Job-specific 90 against Job-specific 50 (not General 64): +40.
    expect(changeLine(alternating)).toBe("+40 points since your last scan");
    // From a General start: General 64 against General 58 (not Job-specific 50): +6.
    expect(changeLine(alternating.slice(1))).toBe("+6 points since your last scan");
  });

  it("the General and Job-specific filters are unchanged: the two newest of that kind", () => {
    const mixed = [job(80, 20), ...rows, job(62, 1)];
    expect(changeLine(filterScans(mixed, "general"))).toBe("+6 points since your last scan");
    expect(changeLine(filterScans(mixed, "job_specific"))).toBe("+9 points since your last scan");
    expect(cards({ ...free, scans: mixed }, { filter: "general" })).toContain(
      ">+6 points since your last scan<",
    );
  });
});

describe("the trend line", () => {
  const chart = (scores: number[], animate = false) =>
    html(
      renderToStaticMarkup(
        createElement(TrendChartView, {
          scans: scores.map((score, index) => ({
            scan_session_id: null,
            scan_type: "general" as const,
            score,
            scanned_at: `2026-10-${String(index + 1).padStart(2, "0")}T10:00:00.000Z`,
          })),
          animate,
          size: { width: 800, height: 144, labelSlot: 72 },
        }),
      ),
    );

  it("colours the latest dot amber at 74 and green at 75, and only the latest", () => {
    expect(chart([60, 74])).toMatch(/<circle[^>]*data-tone="flagged"[^>]*r="6"/);
    expect(chart([60, 75])).toMatch(/<circle[^>]*data-tone="strong"[^>]*r="6"/);
    expect(chart([80, 74]).match(/data-tone=/g)).toHaveLength(1);
    expect(CSS).toMatch(/\.flagged \{\s+fill: var\(--color-warning\);/);
    expect(CSS).toMatch(/\.strong \{\s+fill: var\(--color-success\);/);
    expect(CSS).not.toContain("--color-error");
  });

  it("scales to the data, spaces dots by order and puts each date under its dot", () => {
    expect(chartRange([49, 53, 71, 58, 64])).toEqual({ low: 40, high: 80 });
    expect(chartRange([100])).toEqual({ low: 80, high: 100 });
    expect(chartRange([0])).toEqual({ low: 0, high: 20 });
    expect(chartPoints([49, 64]).map((point) => point.x)).toEqual([0, 1]);
    expect(chartPoints([60])[0]?.x).toBe(0.5);
    const page = chart([49, 53, 71]);
    for (const left of ["0.00%", "50.00%", "100.00%"]) {
      expect(page).toContain(`cx="${left}"`);
      expect(page).toContain(`left:${left}`);
    }
    // A narrow plot shows fewer dates, always the latest, never more than fit.
    expect(labelIndexes(5, 10)).toEqual([0, 1, 2, 3, 4]);
    expect(labelIndexes(20, 4)).toEqual([5, 12, 19]);
    expect(labelIndexes(20, 1)).toEqual([19]);
    // The latest dot appears last, as the line reaches it.
    const delays = dotDelays(chartPoints([49, 53, 71]), 800, 144);
    expect(delays[0]).toBe(0);
    expect(delays.at(-1)).toBe(1);
  });

  it("with reduced motion shows at once: no animation class, and the CSS stops it too", () => {
    expect(chart([49, 64], true)).toMatch(/class="[^"]*line[^"]*animate/);
    const still = chart([49, 64], false);
    expect(still).not.toContain("animate");
    expect(still).toContain('pathLength="1"');
    expect(CSS).toMatch(
      /@media \(prefers-reduced-motion: reduce\) \{\s+\.line\.animate,\s+\.dot\.animate \{\s+animation: none;/,
    );
    // Only opacity, transform and stroke-dashoffset move.
    const frames = [...CSS.matchAll(/@keyframes [a-z-]+ \{([\s\S]*?)\n\}/g)].map(
      ([, body]) => body,
    );
    for (const body of frames) {
      const properties = [...(body ?? "").matchAll(/([a-z-]+):/g)].map(([, name]) => name);
      for (const name of properties) {
        expect(["opacity", "transform", "stroke-dashoffset"]).toContain(name);
      }
    }
  });
});

describe("the filter and the limits", () => {
  it("the switch changes both the chart and the list", () => {
    const all = cards(pro);
    expect(dots(all)).toBe(5);
    expect(listRows(all)).toBe(5);
    const general = cards(pro, { filter: "general" });
    expect(dots(general)).toBe(4);
    expect(listRows(general)).toBe(4);
    expect(general).not.toMatch(/rowType[^"]*">Job-specific</);
    expect(all).toMatch(/rowType[^"]*">Job-specific</);
    expect(general).toContain(`>${text.list.titles.general}</h2>`);
    const job = cards(pro, { filter: "job_specific" });
    expect(dots(job)).toBe(1);
    expect(listRows(job)).toBe(1);
    // A radio group with the chosen filter checked and the only one in the tab order.
    expect(general).toMatch(/role="radiogroup" aria-label="Show scans"/);
    expect(general).toMatch(/role="radio" aria-checked="true" tabindex="0"[^>]*>General</);
    expect(general.match(/tabindex="-1"/g)).toHaveLength(2);
  });

  it("the chart shows the newest 20 and the list shows 20 more each time", () => {
    const many: HistoryResponse = {
      ...pro,
      scans: Array.from({ length: 45 }, (_, index) => ({
        scan_session_id: `s${index}`,
        scan_type: "general" as const,
        score: 40 + (index % 30),
        scanned_at: new Date(Date.UTC(2026, 10, 30) - index * 86_400_000).toISOString(),
      })),
    };
    expect(CHART_LIMIT).toBe(20);
    const shown = chartScans(many.scans);
    expect(shown).toHaveLength(20);
    // Oldest first, ending with the newest scan.
    expect(shown.at(-1)).toEqual(many.scans[0]);
    expect(shown[0]).toEqual(many.scans[19]);

    const first = cards(many);
    expect(dots(first)).toBe(20);
    expect(listRows(first)).toBe(20);
    expect(first).toContain(`>${text.list.showMore}</button>`);
    expect(listRows(cards(many, { count: 40 }))).toBe(40);
    const last = cards(many, { count: 60 });
    expect(listRows(last)).toBe(45);
    expect(last).not.toContain(text.list.showMore);
    expect(cards(pro)).not.toContain(text.list.showMore);
  });
});

describe("loading", () => {
  it("only a real signed-out answer goes to log in; a failure shows a retry", () => {
    const me = { kind: "ok" as const, data: { user } };
    const history = { kind: "ok" as const, data: free };
    expect(historyLoad(me, history)).toEqual({ kind: "ready", user, history: free });
    expect(historyLoad({ kind: "error", code: "not_signed_in" }, history)).toEqual({
      kind: "signedOut",
    });
    expect(historyLoad(me, { kind: "error", code: "not_signed_in" })).toEqual({
      kind: "signedOut",
    });
    expect(historyLoad(me, { kind: "network" })).toEqual({ kind: "failed" });
    expect(historyLoad(me, { kind: "error", code: "internal_error" })).toEqual({
      kind: "failed",
    });
    const page = html(renderToStaticMarkup(createElement(HistoryScreen)));
    expect(page).toContain(text.loading);
    expect(page).not.toContain(text.trend.title);
    expect(metadata.robots).toEqual({ index: false, follow: false });
  });
});
