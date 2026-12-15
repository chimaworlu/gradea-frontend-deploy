import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/history/[id]/page";
import {
  ArchiveStrip,
  HistoricalReviewScreen,
  RefusedView,
  SavedScan,
  SavedScanTopBar,
} from "../components/history/HistoricalReviewScreen";
import { ChangesMadePopup } from "../components/results/AutoFix";
import { ReadyJobResults, ReadyResults } from "../components/results/ResultsScreen";
import type {
  AuthUser,
  HistoricalReviewResponse,
  ScanResultResponse,
  ScoreCategory,
  WorkingCopyChange,
} from "../lib/api/shared";
import { getContent } from "../lib/content";
import {
  archiveLine,
  archiveTitle,
  endedFrom,
  historicalReviewPath,
  reviewLoad,
  savedResult,
  type SavedResult,
} from "../lib/historical-review";
import type { ScoredJobResult } from "../lib/scan/result";
import type { Viewer } from "../lib/scan/upload";

// F4 Historical Review (Build Plan Phase 5, PRD Section 15, FR-19): a saved copy, read only.

const text = getContent("app/historical-review");
const results = getContent("app/results");
const jobText = getContent("app/job-results");
const errors = getContent("shared/errors").byCode;
const html = (element: ReactElement) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");

const user: AuthUser = {
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
  subscription_status: "pro",
  subscription_plan: "monthly",
  subscription_expires_at: "2026-12-10T10:00:00.000Z",
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
  created_at: "2026-10-01T00:00:00.000Z",
};
const viewer: Viewer = { kind: "signedIn", user };

const CATEGORIES: ScoreCategory[] = [
  "impact_achievements",
  "brevity_style",
  "leadership_growth",
  "ats_formatting",
];

const changes: WorkingCopyChange[] = [
  {
    change_id: "w1",
    line_id: "c0l0",
    source: "autofix",
    text: "Cut onboarding time by 30% across web and mobile.",
    placement: null,
    category: "impact_achievements",
    keyword: null,
  },
];

/** A PRO General result: every category open, two flagged lines each, one change saved. */
const general: ScanResultResponse = {
  scan_session_id: "s1",
  status: "done",
  failure: null,
  career_level_used: "entry",
  overall_score: 64,
  categories: CATEGORIES.map((category, index) => ({
    category,
    score: 52 + index,
    flagged_count: 2,
    locked: false,
  })),
  line_detail: {
    status: "done",
    category: "impact_achievements",
    lines: [],
    summary: null,
    file_issues: [],
    categories: CATEGORIES.map((category, index) => ({
      category,
      summary: `Summary ${index}.`,
      file_issues: [],
      lines: [0, 1].map((n) => ({
        line_id: `c${index}l${n}`,
        section: "experience" as const,
        index: n,
        index_in_section: n,
        text: `Line ${n} of category ${index}.`,
        issue: "no_numbers" as const,
        reason: `Reason ${n} of category ${index}.`,
        autofixable: true,
      })),
    })),
  },
  cv: [
    {
      section: "experience",
      lines: [0, 1].map((n) => ({
        line_id: `c0l${n}`,
        section: "experience" as const,
        index_in_section: n,
        kind: "bullet" as const,
        text: `Line ${n} of category 0.`,
        flagged: true,
      })),
    },
  ],
  passed_checks: ["every_role_has_dates"],
  working_copy: changes,
  autofix_trial_used: false,
  retry_after: null,
};

/** A PRO Job-specific result: matched words (one without its detail), missing words, lines to tailor. */
const job: ScoredJobResult = {
  scan_type: "smart_target",
  scan_session_id: "s2",
  status: "done",
  failure: null,
  career_level_used: "entry",
  relevancy_score: 72,
  summary: "You match 3 of 5 keywords.",
  keyword_groups: [
    {
      group: "hard_skills",
      matched_count: 2,
      missing_count: 2,
      matched: ["Prototyping", "Figma"],
      matched_details: [
        {
          keyword: "Prototyping",
          jd_quote: "Prototyping in Figma",
          mention_count: 2,
          cv_quote: null,
        },
      ],
      missing: ["Wireframing", "A/B testing"].map((keyword) => ({
        keyword,
        reason: "The job asks for it. Name it if you have done it.",
        jd_quote: null,
        mention_count: 1,
        fit_places: [],
      })),
    },
  ],
  missing_locked: false,
  job_description: "The result's own copy.",
  tailor_groups: [
    {
      group: "hard_skills",
      line_count: 1,
      locked: false,
      lines: [{ line_id: "t1", reason: "Name the payments work you owned.", autofixable: true }],
    },
  ],
  cv: [
    {
      section: "experience",
      lines: [
        {
          line_id: "t1",
          section: "experience",
          index_in_section: 0,
          kind: "bullet",
          text: "Own product design end to end.",
          flagged: false,
        },
      ],
    },
  ],
  working_copy: [],
  autofix_trial_used: false,
  retry_after: null,
};

const review = (
  result: ScanResultResponse | ScoredJobResult,
  changesTo: Partial<HistoricalReviewResponse> = {},
): HistoricalReviewResponse => ({
  scan_session_id: result.scan_session_id,
  scan_type: "scan_type" in result ? "smart_target" : "general",
  scanned_at: "2026-11-12T10:00:00.000Z",
  career_level_used: "entry",
  read_only: true,
  job_description: "scan_type" in result ? "Saved job description: payments team, Figma." : null,
  result,
  ...changesTo,
});

const saved = (data: HistoricalReviewResponse): SavedResult => {
  const value = savedResult(data);
  if (value === undefined) throw new Error("fixture is not a saved result");
  return value;
};

const savedPage = (data: HistoricalReviewResponse) =>
  html(createElement(SavedScan, { review: data, saved: saved(data), viewer }));

/** Every way the live page lets a person change the scan. None may show on a saved copy. */
const ACTIONS = [
  results.middleDetail.autofix,
  results.middleDetail.weakArea.title,
  getContent("app/rescore").topBar.rescore,
  results.changesMade.undo,
  results.leftRail.magicWrite,
  jobText.keywordMatch.tapMissing,
  'data-autofix="',
];

describe("the archive strip", () => {
  it("General: the date, the type, the career level, the score and the saved-copy line", () => {
    const data = review(general);
    expect(archiveTitle(data)).toBe("Scan from 12 Nov 2026");
    expect(archiveLine(data, saved(data))).toBe(
      "General · Entry level · Score 64 · This is a saved copy, so it cannot be changed.",
    );
    const page = savedPage(data);
    expect(page).toContain(">Scan from 12 Nov 2026<");
    expect(page).toMatch(/<a[^>]*href="\/upload"[^>]*>Scan again<\/a>/);
  });

  it("Job-specific: the Relevancy percentage, and no career level when the scan had none", () => {
    const data = review(job);
    expect(archiveTitle(review(job, { scanned_at: "2026-10-28T10:00:00.000Z" }))).toBe(
      "Scan from 28 Oct 2026",
    );
    expect(archiveLine(data, saved(data))).toBe(
      "Job-specific · Entry level · Relevancy 72% · This is a saved copy, so it cannot be changed.",
    );
    const noLevel = review(job, { career_level_used: null });
    expect(archiveLine(noLevel, saved(noLevel))).toBe(
      "Job-specific · Relevancy 72% · This is a saved copy, so it cannot be changed.",
    );
  });

  it("keeps its size while loading, with nothing to read or press", () => {
    const strip = html(createElement(ArchiveStrip));
    expect(strip).toContain('aria-hidden="true"');
    expect(strip).not.toContain(text.archive.scanAgain);
    expect(strip).not.toMatch(/<a /);
  });
});

describe("the top bar", () => {
  it("has Back to Dashboard, the PRO chip and More, with no Re-score and no mode switch", () => {
    const bar = html(
      createElement(SavedScanTopBar, { viewer, scanType: "general", scanSessionId: "s1" }),
    );
    expect(bar).toMatch(/<a[^>]*href="\/dashboard"[^>]*>.*Back to Dashboard<\/a>/);
    expect(bar).toContain(`>${getContent("app/rescore").topBar.pro}<`);
    expect(bar).toContain(`aria-label="${getContent("app/rescore").topBar.more.button}"`);
    expect(bar).not.toContain(getContent("app/rescore").topBar.rescore);
    expect(bar).not.toContain(getContent("app/rescore").topBar.modeSwitchLabel);
    expect(bar).not.toContain("aria-pressed");
  });
});

describe("read only", () => {
  it("shows no action anywhere, on General and on Job-specific, where the live page has them", () => {
    // The live PRO pages do offer them, so their absence below is the saved copy's doing.
    const live = html(
      createElement(ReadyResults, { scanSessionId: "s1", result: general, viewer }),
    );
    expect(live).toContain(results.middleDetail.autofix);
    expect(live).toContain(results.middleDetail.weakArea.title);
    expect(live).toContain(results.leftRail.magicWrite);
    const liveJob = html(
      createElement(ReadyJobResults, { scanSessionId: "s2", result: job, viewer }),
    );
    expect(liveJob).toContain(results.middleDetail.autofix);
    expect(liveJob).toContain(jobText.keywordMatch.tapMissing);

    for (const page of [savedPage(review(general)), savedPage(review(job))]) {
      for (const action of ACTIONS) expect(page).not.toContain(action);
      // Changes made stays in the rail.
      expect(page).toContain(`>${results.leftRail.changesMade}<`);
    }
  });

  it("General: flagged lines keep their message and the saved change, with no button", () => {
    const page = savedPage(review(general));
    expect(page).toContain(">Reason 1 of category 0.<");
    // The change saved in that session is shown in place of its line, as on the live page.
    expect(page).toContain(">Cut onboarding time by 30% across web and mobile.<");
    expect(page).toContain(`>${results.middleDetail.passedChecks.heading}<`);
  });

  it("Changes made lists the session's changes without Undo", () => {
    const props = {
      scanSessionId: "s1",
      changes,
      lines: new Map([["c0l0", { lineId: "c0l0", meta: "Experience", text: "Line 0." }]]),
      onUndone: () => undefined,
      onClose: () => undefined,
    };
    const saved = html(createElement(ChangesMadePopup, { ...props, readOnly: true }));
    expect(saved).toContain(">Cut onboarding time by 30% across web and mobile.<");
    expect(saved).toContain(`>${results.changesMade.savedIntro}<`);
    expect(saved).not.toContain(`>${results.changesMade.undo}<`);
    expect(saved).not.toContain(results.changesMade.intro);
    // The live popup has Undo, so the test above is not empty.
    expect(html(createElement(ChangesMadePopup, props))).toContain(`>${results.changesMade.undo}<`);
  });
});

describe("Job-specific", () => {
  it("shows the saved job description in the collapsed Job description row", () => {
    const page = savedPage(review(job));
    expect(page).toMatch(/<button[^>]*aria-expanded="false"[^>]*>.*Job description/);
    expect(page).toContain("Saved job description: payments team, Figma.");
    expect(page).not.toContain("The result's own copy.");
  });

  it("missing keywords are plain chips; a matched one opens only with its saved detail", () => {
    const page = savedPage(review(job));
    for (const keyword of ["Wireframing", "A/B testing"]) {
      expect(page).toMatch(new RegExp(`<span[^>]*data-plain-chip=""[^>]*>\\+ ${keyword}</span>`));
      expect(page).not.toMatch(new RegExp(`<button[^>]*>\\+ ${keyword}<`));
    }
    // Prototyping has its detail: it opens the Matched popup. Figma has none: a plain chip.
    expect(page).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>.*?Prototyping<\/button>/);
    expect(page).toMatch(/<span[^>]*data-plain-chip=""[^>]*>.*?Figma<\/span>/);
    expect(page).toContain(`>${jobText.keywordMatch.missingFromCv}<`);
    // The lines to tailor keep their reason, with no AutoFix.
    expect(page).toContain(">Name the payments work you owned.<");
  });
});

describe("refusals, failures and loading", () => {
  const ok = <T>(data: T) => ({ kind: "ok" as const, data });
  const me = ok({ user });

  it("maps each answer: refusals, a failure, signed out and ready", () => {
    expect(reviewLoad(me, { kind: "error", code: "pro_required" })).toEqual({
      kind: "refused",
      user,
      reason: "pro_required",
    });
    for (const code of ["not_found", "validation_failed"] as const) {
      expect(reviewLoad(me, { kind: "error", code })).toMatchObject({ reason: "not_found" });
    }
    // A failure is never a refusal and never "signed out".
    expect(reviewLoad(me, { kind: "network" }).kind).toBe("failed");
    expect(reviewLoad(me, { kind: "error", code: "internal_error" }).kind).toBe("failed");
    expect(reviewLoad({ kind: "network" }, ok(review(general))).kind).toBe("failed");
    expect(reviewLoad({ kind: "error", code: "not_signed_in" }, { kind: "network" }).kind).toBe(
      "signedOut",
    );
    expect(reviewLoad(me, ok(review(general))).kind).toBe("ready");
    // An unscored result is no saved copy to show.
    expect(reviewLoad(me, ok(review({ ...general, overall_score: null }))).kind).toBe("refused");
  });

  it("not found and Free: the contract's words and the way back to History, no Get PRO", () => {
    for (const reason of ["not_found", "pro_required"] as const) {
      const page = html(createElement(RefusedView, { refused: { reason, ended: undefined } }));
      expect(page).toContain(`>${errors[reason]}<`);
      expect(page).toMatch(/<a[^>]*href="\/history"[^>]*>Back to History<\/a>/);
      expect(page).not.toContain(text.refused.getProAgain);
    }
  });

  it("an ended plan: Your PRO has ended, the saved-until date and Get PRO again going to E1", () => {
    const history = ok({
      scans: [],
      change: null,
      pro_ended: true,
      saved_until: "2027-11-12T10:00:00.000Z",
    });
    const ended = endedFrom(history);
    expect(ended).toEqual({ savedUntil: "2027-11-12T10:00:00.000Z" });
    expect(endedFrom({ ...history, data: { ...history.data, pro_ended: false } })).toBeUndefined();
    expect(endedFrom({ kind: "network" })).toBeUndefined();
    const page = html(createElement(RefusedView, { refused: { reason: "pro_required", ended } }));
    expect(page).toContain(`>${getContent("app/history").ended.title}<`);
    expect(page).toContain("Your past results are saved until 12 Nov 2027.");
    expect(page).toMatch(/<a class="[^"]*primary[^"]*" href="\/billing\/plans">Get PRO again<\/a>/);
    expect(page).toMatch(/href="\/history"/);
  });

  it("opens on a loading page with no error and no sign-in, kept out of search", () => {
    const page = html(createElement(HistoricalReviewScreen, { scanSessionId: "s1" }));
    expect(page).toContain(`>${text.loading}<`);
    expect(page).not.toContain(text.loadError.retry);
    expect(page).not.toContain(getContent("shared/account-menu").topBar.logIn);
    expect(metadata.robots).toEqual({ index: false, follow: false });
    expect(historicalReviewPath("a b")).toBe("/history/a%20b");
  });
});
