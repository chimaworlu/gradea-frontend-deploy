import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { SavedScan } from "../components/history/HistoricalReviewScreen";
import { ReadyJobResults, ReadyResults } from "../components/results/ResultsScreen";
import type {
  AuthUser,
  HistoricalReviewResponse,
  JobKeywordGroup,
  ScanResultResponse,
  ScoreCategory,
} from "../lib/api/shared";
import { getContent } from "../lib/content";
import { savedResult } from "../lib/historical-review";
import {
  allKeywordsMatched,
  categoryRows,
  noIssuesSummary,
  nothingToTailor,
  type ScoredJobResult,
} from "../lib/scan/result";
import type { Viewer } from "../lib/scan/upload";

// F9 empty states on the results pages (Build Plan Phase 5): all keywords matched, nothing to
// tailor, and a General category with no issues. Live and on the saved copy (F4).

const results = getContent("app/results");
const jobText = getContent("app/job-results");
const html = (element: ReactElement) => renderToStaticMarkup(element).replaceAll("&#x27;", "'");

const user = (subscription_status: AuthUser["subscription_status"]): AuthUser => ({
  id: "u1",
  email: "someone@example.test",
  career_level: "entry",
  subscription_status,
  subscription_plan: subscription_status === "free" ? null : "monthly",
  subscription_expires_at: subscription_status === "free" ? null : "2026-12-10T10:00:00.000Z",
  grace_until: null,
  region: "nigeria",
  role: "user",
  sign_in_method: "email",
  auto_renew: false,
  renewal_failed: false,
  renewal_retry_at: null,
  created_at: "2026-10-01T00:00:00.000Z",
});
const pro: Viewer = { kind: "signedIn", user: user("pro") };
const free: Viewer = { kind: "signedIn", user: user("free") };

const CATEGORIES: ScoreCategory[] = [
  "impact_achievements",
  "brevity_style",
  "leadership_growth",
  "ats_formatting",
];

/** A matched-only group: every word found, with its detail so the chip opens C2. */
const matchedGroup = (group: JobKeywordGroup["group"], words: string[]): JobKeywordGroup => ({
  group,
  matched_count: words.length,
  missing_count: 0,
  matched: words,
  matched_details: words.map((keyword) => ({
    keyword,
    jd_quote: `${keyword} in the job`,
    mention_count: 1,
    cv_quote: null,
  })),
  missing: [],
});

const tailorLine = {
  group: "hard_skills" as const,
  line_count: 1,
  locked: false,
  lines: [{ line_id: "t1", reason: "Name the payments work you owned.", autofixable: true }],
};
const noTailor = [{ group: "hard_skills" as const, line_count: 0, locked: false, lines: [] }];

function job(changes: Partial<ScoredJobResult> = {}): ScoredJobResult {
  return {
    scan_type: "smart_target",
    scan_session_id: "s2",
    status: "done",
    failure: null,
    career_level_used: "entry",
    relevancy_score: 72,
    summary: "A summary.",
    keyword_groups: [
      matchedGroup("hard_skills", ["Prototyping", "Figma"]),
      matchedGroup("soft_skills", ["Ownership"]),
    ],
    missing_locked: false,
    job_description: "The job description.",
    tailor_groups: [tailorLine],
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
    ...changes,
  };
}

/** One group with two missing words, as PRO receives them. */
const withMissing: JobKeywordGroup = {
  group: "titles_certifications_tools",
  matched_count: 1,
  missing_count: 2,
  matched: ["FigJam"],
  matched_details: [],
  missing: ["Sketch", "Miro"].map((keyword) => ({
    keyword,
    reason: "The job asks for it.",
    jd_quote: null,
    mention_count: 1,
    fit_places: [],
  })),
};

/** A General result where Impact & Achievements has no issue and the other three have some. */
function general(summary: string | null = null): ScanResultResponse {
  return {
    scan_session_id: "s1",
    status: "done",
    failure: null,
    career_level_used: "entry",
    overall_score: 64,
    categories: CATEGORIES.map((category, index) => ({
      category,
      score: index === 0 ? 100 : 60 + index,
      flagged_count: index === 0 ? 0 : 2,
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
        summary: index === 0 ? summary : `Summary ${index}.`,
        file_issues: [],
        lines:
          index === 0
            ? []
            : [0, 1].map((n) => ({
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
    cv: [],
    passed_checks: ["contact_details_present", "every_role_has_dates"],
    working_copy: [],
    autofix_trial_used: false,
    retry_after: null,
  };
}

const live = (result: ScoredJobResult, viewer: Viewer = pro) =>
  html(createElement(ReadyJobResults, { scanSessionId: "s2", result, viewer }));
const liveGeneral = (result: ScanResultResponse) =>
  html(createElement(ReadyResults, { scanSessionId: "s1", result, viewer: pro }));

/** The same result as a saved copy at /history/[id] (F4). */
function saved(result: ScoredJobResult | ScanResultResponse): string {
  const isJob = "scan_type" in result;
  const review: HistoricalReviewResponse = {
    scan_session_id: result.scan_session_id,
    scan_type: isJob ? "smart_target" : "general",
    scanned_at: "2026-11-12T10:00:00.000Z",
    career_level_used: "entry",
    read_only: true,
    job_description: isJob ? "Saved job description." : null,
    result,
  };
  const value = savedResult(review);
  if (value === undefined) throw new Error("fixture is not a saved result");
  return html(createElement(SavedScan, { review, saved: value, viewer: pro }));
}

const goodNews = (page: string) => page.match(/data-good-news="(navy|green)"/g) ?? [];

describe("Job-specific, every keyword matched", () => {
  it("shows one card with the server's count and drops the missing rows and the tap hint", () => {
    expect(allKeywordsMatched({ missing: 0, total: 3 })).toBe(true);
    // No keyword at all is not a match to praise.
    expect(allKeywordsMatched({ missing: 0, total: 0 })).toBe(false);
    expect(allKeywordsMatched({ missing: 1, total: 3 })).toBe(false);

    const page = live(job());
    expect(page).toContain(">You match all 3 keywords from this job description.<");
    expect(page).toContain(">You match all 3 keywords<");
    expect(page).toContain(`>${jobText.keywordMatch.allMatched.body}<`);
    expect(page).not.toContain(jobText.keywordMatch.missingFromCv);
    expect(page).not.toContain(jobText.keywordMatch.tapMissing);
    // Matched chips stay, because they are the way into the C2 Matched popup.
    expect(page).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>.*Prototyping<\/button>/);
  });

  it("does not show while any keyword is missing", () => {
    const page = live(job({ keyword_groups: [matchedGroup("hard_skills", ["Figma"]), withMissing] }));
    expect(page).not.toContain(jobText.keywordMatch.allMatched.body);
    expect(page).toContain(">You match 2 of 4 keywords from this job description.");
    expect(page).toContain(jobText.keywordMatch.missingFromCv);
  });

  it("Free gets it from the counts alone, and Free never sees a missing word", () => {
    const page = live(job({ missing_locked: true }), free);
    expect(page).toContain(">You match all 3 keywords<");
    // Free with missing words: counts only, no card, no word.
    const missingFree = live(
      job({
        missing_locked: true,
        keyword_groups: [{ ...withMissing, missing: [] }],
      }),
      free,
    );
    expect(missingFree).not.toContain(jobText.keywordMatch.allMatched.body);
    expect(missingFree).not.toContain("Sketch");
  });
});

describe("Job-specific, nothing to tailor", () => {
  it("shows the card under the heading, with no AutoFix and no Show more", () => {
    expect(nothingToTailor(job({ tailor_groups: noTailor }))).toBe(true);
    const page = live(job({ tailor_groups: noTailor }));
    expect(page).toContain(`>${jobText.tailor.heading}<`);
    expect(page).toContain(`>${jobText.tailor.nothing.title}<`);
    expect(page).toContain(">Your CV already speaks this job's language.<");
    expect(page).not.toContain(results.middleDetail.autofix);
    expect(page).not.toContain("Show 1 more");
  });

  it("shows even when keywords are missing: the two are separate checks", () => {
    const page = live(job({ tailor_groups: noTailor, keyword_groups: [withMissing] }));
    expect(page).toContain(`>${jobText.tailor.nothing.title}<`);
    expect(page).toContain(jobText.keywordMatch.missingFromCv);
    expect(page).not.toContain(jobText.keywordMatch.allMatched.body);
  });

  it("is not shown when there are lines, even ones Free cannot see", () => {
    expect(live(job())).not.toContain(jobText.tailor.nothing.title);
    const locked = job({ tailor_groups: [{ ...noTailor[0]!, line_count: 2, locked: true }] });
    expect(nothingToTailor(locked)).toBe(false);
    expect(live(locked, free)).not.toContain(jobText.tailor.nothing.title);
  });

  it("both cards are navy, never green, red or amber", () => {
    const page = live(job({ tailor_groups: noTailor }));
    expect(goodNews(page)).toEqual(['data-good-news="navy"', 'data-good-news="navy"']);
  });
});

describe("General category with no issues", () => {
  it("stays open: 0 issues in the header and the rail, the summary, the green card, passed checks", () => {
    const result = general();
    expect(categoryRows(result)[0]?.state).toBe("noIssues");
    const page = liveGeneral(result);
    expect(page).toContain(">100 out of 100 · 0 issues<");
    expect(page).toContain("100 · 0 issues");
    expect(page).toContain(">Your bullets show clear results. Nice work.<");
    expect(page).toContain(`>${results.middleDetail.noIssues.title}<`);
    expect(page).toContain(`>${results.middleDetail.noIssues.body}<`);
    expect(goodNews(page)).toEqual(['data-good-news="green"']);
    expect(page).toContain(`>${results.middleDetail.passedChecks.heading}<`);
    // No flagged list, no AutoFix, no weak area card.
    expect(page).not.toContain(`>${results.middleDetail.flaggedLines}<`);
    expect(page).not.toContain(results.middleDetail.autofix);
    expect(page).not.toContain(results.middleDetail.weakArea.title);
  });

  it("uses the server's summary when it sent one", () => {
    expect(liveGeneral(general("The server's own line."))).toContain(">The server's own line.<");
  });

  it("has a plain positive line for each of the four categories", () => {
    expect(CATEGORIES.map((category) => noIssuesSummary(category, null))).toEqual([
      "Your bullets show clear results. Nice work.",
      "Your lines are short and easy to read. Nice work.",
      "Your CV shows you leading and growing. Nice work.",
      "Hiring software can read your CV cleanly. Nice work.",
    ]);
    expect(noIssuesSummary("brevity_style", "Kept.")).toBe("Kept.");
  });
});

describe("the same states on the saved copy (F4)", () => {
  it("look the same and show no action buttons", () => {
    const jobPage = saved(job({ tailor_groups: noTailor }));
    expect(jobPage).toContain(">You match all 3 keywords<");
    expect(jobPage).toContain(`>${jobText.tailor.nothing.title}<`);
    expect(jobPage).not.toContain(jobText.keywordMatch.missingFromCv);

    const generalPage = saved(general());
    expect(generalPage).toContain(">100 out of 100 · 0 issues<");
    expect(generalPage).toContain(`>${results.middleDetail.noIssues.title}<`);
    expect(goodNews(generalPage)).toEqual(['data-good-news="green"']);

    for (const page of [jobPage, generalPage]) {
      expect(page).not.toContain(results.middleDetail.autofix);
      expect(page).not.toContain(results.leftRail.magicWrite);
      expect(page).not.toContain(results.changesMade.undo);
    }
  });

  it("nothing to tailor with missing keywords: plain chips, no button", () => {
    const page = saved(job({ tailor_groups: noTailor, keyword_groups: [withMissing] }));
    expect(page).toContain(`>${jobText.tailor.nothing.title}<`);
    expect(page).toContain("data-plain-chip");
    expect(page).not.toMatch(/<button[^>]*>\+ Sketch/);
  });
});
