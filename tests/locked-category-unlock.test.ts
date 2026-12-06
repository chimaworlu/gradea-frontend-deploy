import { createElement, isValidElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { CategoryDetail, UnlockCategory } from "../components/results/ResultsScreen";
import type { ScanResultResponse } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { categoryRows } from "../lib/scan/result";

// "Unlock with PRO" under a locked category (B3 Free, Locked category). It opens B7 Get PRO.

const label = getContent("app/results").middleDetail.locked.unlock;

/** A Free result: Impact & Achievements open, Brevity & Style locked with 3 flagged lines. */
const result: ScanResultResponse = {
  scan_session_id: "scan1",
  status: "done",
  failure: null,
  career_level_used: "mid",
  overall_score: 64,
  categories: [
    { category: "impact_achievements", score: 52, flagged_count: 1, locked: false },
    { category: "brevity_style", score: 68, flagged_count: 3, locked: true },
    { category: "leadership_growth", score: 61, flagged_count: 0, locked: true },
    { category: "ats_formatting", score: 74, flagged_count: 2, locked: true },
  ],
  line_detail: {
    status: "done",
    category: "impact_achievements",
    lines: [],
    summary: null,
    file_issues: [],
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

function detail(autofix: AutoFixContext | undefined, category = "brevity_style"): string {
  const row = categoryRows(result).find((item) => item.category === category);
  if (row === undefined) throw new Error("no row");
  return renderToStaticMarkup(
    createElement(CategoryDetail, {
      row,
      result,
      activeLine: undefined,
      onLineSelect: () => undefined,
      autofix,
    }),
  );
}

const button = new RegExp(
  `<button[^>]*aria-haspopup="dialog"[^>]*data-unlock="category"[^>]*>${label}</button>`,
);

describe("Unlock with PRO on a locked category", () => {
  it("shows for Free under the locked cards, with no price", () => {
    const html = detail(context({}));
    expect(categoryRows(result).find((row) => row.category === "brevity_style")?.state).toBe(
      "locked",
    );
    expect(html).toMatch(button);
    // After the three blurred cards, as drawn.
    expect(html.indexOf("data-unlock")).toBeGreaterThan(html.lastIndexOf("</ul>"));
    expect(html).not.toMatch(/₦|\$\d|spots left/);
  });

  it("never shows for PRO, in a saved copy from History, or on an open category", () => {
    expect(detail(context({ plan: "pro" }))).not.toContain(label);
    expect(detail(context({ readOnly: true }))).not.toContain(label);
    expect(detail(context({}), "impact_achievements")).not.toContain(label);
    expect(UnlockCategory({ autofix: undefined })).toBeNull();
  });

  it("pressing it opens B7 with that button, so focus can go back to it", () => {
    const openGetPro = vi.fn();
    const element = UnlockCategory({ autofix: context({ openGetPro }) });
    if (!isValidElement<{ onClick: (event: { currentTarget: object }) => void }>(element)) {
      throw new Error("no button");
    }
    const opener = { id: "unlock" };
    element.props.onClick({ currentTarget: opener });
    expect(openGetPro).toHaveBeenCalledWith(opener);
  });
});
