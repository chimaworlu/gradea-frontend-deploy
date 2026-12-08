import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { CategoryDetail } from "../components/results/ResultsScreen";
import type { ScanResultResponse } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { downloadOn } from "../lib/scan/download";
import { categoryRows } from "../lib/scan/result";

// The Tables file issue points to Download CV's clean version (B8), only where Download CV is on.

const note = getContent("app/results").middleDetail.tablesDownload;
const REASON = "Server reason for tables.";

/** ATS & Formatting open, with a table and an image found in the file. */
const result: ScanResultResponse = {
  scan_session_id: "scan1",
  status: "done",
  failure: null,
  career_level_used: "mid",
  overall_score: 64,
  categories: [
    { category: "impact_achievements", score: 52, flagged_count: 0, locked: false },
    { category: "brevity_style", score: 68, flagged_count: 0, locked: false },
    { category: "leadership_growth", score: 61, flagged_count: 0, locked: false },
    { category: "ats_formatting", score: 74, flagged_count: 2, locked: false },
  ],
  line_detail: {
    status: "done",
    category: "ats_formatting",
    lines: [],
    summary: null,
    file_issues: [
      { issue: "tables", reason: REASON },
      { issue: "images", reason: "Server reason for images." },
    ],
    categories: [],
  },
  cv: [],
  passed_checks: [],
  working_copy: [],
  autofix_trial_used: false,
  retry_after: null,
};

function context(overrides: Partial<AutoFixContext>): AutoFixContext {
  return {
    plan: "free",
    trial: "available",
    changed: new Map(),
    dontKnow: false,
    dontKnowMagicWrite: false,
    changesOpen: false,
    workingCopyCount: 0,
    fixed: new Map(),
    paused: false,
    start: () => undefined,
    dismissDontKnow: () => undefined,
    openChanges: () => undefined,
    added: new Map(),
    magicWriteOpen: false,
    openMagicWrite: () => undefined,
    magicWriteFromDontKnow: () => undefined,
    openKeyword: () => undefined,
    openGetPro: () => undefined,
    ...overrides,
  };
}

function render(autofix: AutoFixContext | undefined): string {
  const row = categoryRows(result).find((item) => item.category === "ats_formatting");
  if (row === undefined) throw new Error("no row");
  return renderToStaticMarkup(
    createElement(CategoryDetail, {
      row,
      result,
      activeLine: undefined,
      onLineSelect: () => undefined,
      autofix,
    }),
  ).replaceAll("&#x27;", "'");
}

function tablesCard(autofix: AutoFixContext | undefined): string {
  const card = render(autofix)
    .split("<li")
    .find((item) => item.includes(REASON));
  if (card === undefined) throw new Error("no Tables card");
  return card;
}

describe("the Tables card's Download CV line", () => {
  it("shows right after the server's text where Download CV is on", () => {
    for (const autofix of [
      context({ plan: "free" }),
      context({ plan: "pro" }),
      context({ plan: "pro", readOnly: true }),
    ]) {
      const card = tablesCard(autofix);
      expect(card).toContain(`>${note}<`);
      expect(card.indexOf(note)).toBeGreaterThan(card.indexOf(REASON));
    }
  });

  it("is hidden for guests and where the menu item is off, and never on other issues", () => {
    for (const autofix of [
      undefined,
      context({ plan: "none" }),
      context({ plan: "free", readOnly: true }),
      context({ plan: "none", readOnly: true }),
    ]) {
      expect(tablesCard(autofix)).not.toContain(note);
    }
    // Once on the page: on the Tables card, not on Images.
    const html = render(context({ plan: "pro" }));
    expect(html.split(note).length).toBe(2);
  });

  it("follows the More menu's rule", () => {
    expect(downloadOn("free", false)).toBe(true);
    expect(downloadOn("pro", false)).toBe(true);
    expect(downloadOn("none", false)).toBe(false);
    expect(downloadOn("pro", true)).toBe(true);
    expect(downloadOn("free", true)).toBe(false);
  });
});
