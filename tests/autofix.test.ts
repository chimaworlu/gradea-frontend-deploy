import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import {
  AutoFixPopup,
  ChangesMadePopup,
  LineCard,
  type AutoFixContext,
  type AutoFixStep,
} from "../components/results/AutoFix";
import { CvPage } from "../components/results/CvPage";
import { showNoteKeepingFocus } from "../components/results/popup-focus";
import { JobResults } from "../components/results/JobResults";
import {
  ReadyJobResults,
  ReadyResults,
  Results,
  shownRows,
} from "../components/results/ResultsScreen";
import type {
  AuthUser,
  AutoFixPart,
  FlaggedLine,
  ScanResultResponse,
  ScoreCategory,
  WorkingCopyChange,
} from "../lib/api/shared";
import { getContent } from "../lib/content";
import {
  autoFixButton,
  autoFixCategory,
  canSendLinks,
  filledLinks,
  fixedByCategory,
  shownIssueCount,
  autoFixOutcome,
  autoFixPlan,
  changedLines,
  dontKnowOffersMagicWrite,
  fixedInCode,
  freeTrial,
  answerAutoFixBlanks,
  autoFixLines,
  readyChange,
  requestAutoFix,
  respondAutoFix,
  skipAutoFixLine,
  undoChange,
  withApproved,
  type AutoFixLine,
  type ReadyChange,
  withoutChange,
} from "../lib/scan/autofix";
import { categoryDetail, categoryRows, type ScoredJobResult } from "../lib/scan/result";

const text = getContent("app/autofix");
const results = getContent("app/results");
const ROOT = join(__dirname, "..");
const CATEGORIES: readonly ScoreCategory[] = [
  "impact_achievements",
  "brevity_style",
  "leadership_growth",
  "ats_formatting",
];

function answer(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

/** The path and JSON body of the one request sent. */
function sent(fetchFn: ReturnType<typeof answer>) {
  const [url, init] = fetchFn.mock.calls[0] ?? [];
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
  return { path: new URL(String(url)).pathname, method: init?.method, body };
}

function line(category: number, index: number): FlaggedLine {
  return {
    line_id: `c${category}l${index}`,
    section: "experience",
    index: category * 10 + index,
    index_in_section: index,
    text: `Line ${index} of category ${category}.`,
    issue: "duty_not_result",
    reason: `Reason ${index} of category ${category}.`,
    autofixable: true,
  };
}

/** A result as Free sees it (one open category) or PRO (all four, none locked). */
function result(plan: "free" | "pro"): ScanResultResponse {
  const detail = CATEGORIES.map((category, index) => ({
    category,
    lines: [line(index, 0), line(index, 1)],
    file_issues: [],
    summary: `Summary of category ${index}.`,
  }));
  const shown = plan === "pro" ? detail : detail.slice(0, 1);
  return {
    scan_session_id: "scan1",
    status: "done",
    failure: null,
    career_level_used: "mid",
    overall_score: 64,
    categories: CATEGORIES.map((category, index) => ({
      category,
      score: 60 + index,
      flagged_count: 2,
      locked: plan === "free" && index !== 0,
    })),
    line_detail: {
      status: "done",
      category: "impact_achievements",
      lines: detail[0]?.lines ?? [],
      summary: detail[0]?.summary ?? null,
      file_issues: [],
      categories: shown,
    },
    cv: [
      {
        section: "experience",
        lines: CATEGORIES.flatMap((_category, index) =>
          [0, 1].map((n) => ({
            line_id: `c${index}l${n}`,
            section: "experience" as const,
            index_in_section: n,
            kind: "bullet" as const,
            text: `Line ${n} of category ${index}.`,
            flagged: index === 0,
          })),
        ),
      },
    ],
    passed_checks: [],
    working_copy: [],
    autofix_trial_used: false,
    retry_after: null,
  };
}

function context(overrides: Partial<AutoFixContext>): AutoFixContext {
  return {
    plan: "pro",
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

function user(status: AuthUser["subscription_status"]): AuthUser {
  return {
    id: "u1",
    email: "person@example.test",
    career_level: "mid",
    subscription_status: status,
    subscription_plan: null,
    subscription_expires_at: null,
    grace_until: null,
    region: "international",
    role: "user",
    sign_in_method: "email",
    auto_renew: false,
    renewal_failed: false,
    renewal_retry_at: null,
    created_at: "2026-11-01T00:00:00.000Z",
  };
}

const change: ReadyChange = {
  change_id: "ch1",
  line_id: "c0l0",
  original_text: "Line 0 of category 0.",
  draft_text: "Rewritten line 0, from the CV.",
  status: "draft",
  in_working_copy: false,
};

// A draft with no blank is one text part holding its line (18 Dec, draft first).
const parts: AutoFixPart[] = [{ kind: "text", text: change.draft_text }];

// The same line with one blank open: no draft_text until it is answered.
const blankParts: AutoFixPart[] = [
  { kind: "text", text: "Cut support tickets" },
  {
    kind: "blank",
    id: "b1",
    blank_kind: "percentage",
    lead: "by",
    label: "By how much?",
    choices: ["10%", "20%"],
    allow_not_sure: true,
    allow_typed: true,
  },
];
const withBlanks = { ...change, draft_text: null };

const autofixLine = { lineId: "c0l0", meta: "Experience", text: "Line 0 of category 0." };

/** The popup on one step, with apostrophes as written (React escapes them in markup). */
function popup(
  step: AutoFixStep,
  plan: "free" | "pro" = "pro",
  line: AutoFixLine = autofixLine,
): string {
  const html = renderToStaticMarkup(
    createElement(AutoFixPopup, {
      scanSessionId: "scan1",
      line,
      plan,
      confirmFirst: false,
      onDraftShown: () => undefined,
      onTrialUsed: () => undefined,
      onApproved: () => undefined,
      onDontKnow: () => undefined,
      onClose: () => undefined,
      initialStep: step,
    }),
  );
  return html.replaceAll("&#x27;", "'");
}

describe("PRO sees four categories, Free sees one (PRD Section 12.1)", () => {
  it("PRO: every category open, each with its own lines, and an AutoFix button on each line", () => {
    const data = result("pro");
    expect(categoryRows(data).map((row) => row.state)).toEqual(["open", "open", "open", "open"]);
    for (const [index, category] of CATEGORIES.entries()) {
      expect(categoryDetail(data, category).lines.map((item) => item.line_id)).toEqual([
        `c${index}l0`,
        `c${index}l1`,
      ]);
      expect(categoryDetail(data, category).summary).toBe(`Summary of category ${index}.`);
    }
    const html = renderToStaticMarkup(
      createElement(Results, { result: data, autofix: context({ plan: "pro" }) }),
    );
    expect(html).not.toContain(">PRO<");
    expect(html.match(/data-autofix="ready"/g)).toHaveLength(2);
    expect(html).toContain(results.leftRail.changesMade);
    expect(html).not.toContain(results.leftRail.autofixTrial.available.title);
  });

  it("Free: one open category, nothing for the locked three, and the free try card", () => {
    const data = result("free");
    expect(categoryRows(data).map((row) => row.state)).toEqual([
      "open",
      "locked",
      "locked",
      "locked",
    ]);
    expect(categoryDetail(data, "brevity_style").lines).toEqual([]);
    const html = renderToStaticMarkup(
      createElement(Results, {
        result: data,
        autofix: context({ plan: "free", trial: "available" }),
      }),
    );
    expect(html).toContain(results.leftRail.autofixTrial.available.title);
    expect(html).toContain(results.leftRail.autofixTrial.available.pickLine);
    expect(html).not.toContain(results.leftRail.changesMade);
    expect(html.match(/data-autofix="ready"/g)).toHaveLength(2);
  });

  it("Free with the try used: the used card with See PRO plans for B7, every button locked", () => {
    const html = renderToStaticMarkup(
      createElement(Results, {
        result: result("free"),
        autofix: context({ plan: "free", trial: "used" }),
      }),
    );
    expect(html).toContain(results.leftRail.autofixTrial.used.title);
    // Phase 6: See PRO plans opens B7 Get PRO; it was switched off before.
    expect(html).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*><span>See PRO plans<\/span>/);
    expect(html).not.toMatch(/<button[^>]*disabled=""[^>]*><span>See PRO plans<\/span>/);
    expect(html).not.toContain('data-autofix="ready"');
    expect(html.match(/aria-label="AutoFix this line. Locked, needs PRO."/g)).toHaveLength(2);
  });

  it("a guest, or a page with no session yet, shows no AutoFix at all", () => {
    expect(autoFixPlan(undefined)).toBe("none");
    expect(autoFixPlan({ kind: "guest" })).toBe("none");
    expect(autoFixPlan({ kind: "signedIn", user: user("free") })).toBe("free");
    expect(autoFixPlan({ kind: "signedIn", user: user("pro") })).toBe("pro");
    expect(autoFixButton("none", "available")).toBe("none");
    const html = renderToStaticMarkup(createElement(Results, { result: result("pro") }));
    expect(html).not.toContain(results.middleDetail.autofix);
  });
});

describe("the free try (C3)", () => {
  it("is used when the result says so, once a change is approved or a draft was shown here", () => {
    expect(freeTrial([], false, false)).toBe("available");
    expect(freeTrial([], false, true)).toBe("used");
    expect(freeTrial([], true, false)).toBe("used");
    expect(
      freeTrial(
        [
          {
            change_id: "ch1",
            line_id: "c0l0",
            source: "autofix",
            placement: null,
            category: null,
            keyword: null,
            text: "x",
          },
        ],
        false,
        false,
      ),
    ).toBe("used");
    expect(autoFixButton("free", "available")).toBe("ready");
    expect(autoFixButton("free", "used")).toBe("locked");
    expect(autoFixButton("pro", "used")).toBe("ready");
  });

  it("a result with autofix_trial_used shows the used card and locked buttons on load", () => {
    const freeViewer = { kind: "signedIn" as const, user: user("free") };
    const used = renderToStaticMarkup(
      createElement(ReadyResults, {
        scanSessionId: "scan1",
        result: { ...result("free"), autofix_trial_used: true },
        viewer: freeViewer,
      }),
    );
    expect(used).toContain(results.leftRail.autofixTrial.used.title);
    expect(used).not.toContain(results.leftRail.autofixTrial.available.title);
    expect(used).not.toContain('data-autofix="ready"');
    expect(used.match(/aria-label="AutoFix this line. Locked, needs PRO."/g)).toHaveLength(2);
    const fresh = renderToStaticMarkup(
      createElement(ReadyResults, {
        scanSessionId: "scan1",
        result: result("free"),
        viewer: freeViewer,
      }),
    );
    expect(fresh).toContain(results.leftRail.autofixTrial.available.title);
    // PRO has no try to spend: the flag changes nothing.
    const pro = renderToStaticMarkup(
      createElement(ReadyResults, {
        scanSessionId: "scan1",
        result: { ...result("pro"), autofix_trial_used: true },
        viewer: { kind: "signedIn", user: user("pro") },
      }),
    );
    expect(pro.match(/data-autofix="ready"/g)).toHaveLength(2);
    expect(pro).not.toContain(results.leftRail.autofixTrial.used.title);
  });

  it("confirms first: the line, the note and Rewrite this line, with nothing sent yet", () => {
    const html = popup({ kind: "confirm" }, "free");
    expect(html).toContain(text.trialConfirm.title);
    expect(html).toContain(autofixLine.text);
    expect(html).toContain(text.trialConfirm.note);
    expect(html).toContain(text.trialConfirm.rewrite);
    expect(html).toContain(text.trialConfirm.cancel);
  });

  it("the server's answers map to the popup's states", () => {
    expect(
      autoFixOutcome({
        kind: "ok",
        data: { outcome: "draft", change, parts, free_tries_left: 1 },
      }),
    ).toEqual({ kind: "draft", change, freeTriesLeft: 1 });
    expect(autoFixOutcome({ kind: "error", code: "autofix_failed" })).toEqual({
      kind: "failed",
      trySpent: false,
    });
    expect(autoFixOutcome({ kind: "error", code: "autofix_trial_used" })).toEqual({
      kind: "trialUsed",
      message: getContent("shared/errors").byCode.autofix_trial_used,
    });
  });
});

describe("which flag to fix, and drafts made in code", () => {
  const flagged: AutoFixLine = {
    ...autofixLine,
    issue: "date_ambiguous",
    category: "ats_formatting",
  };

  it("PRO sends the category of the card; Free and a Job-specific line do not", async () => {
    expect(autoFixCategory("pro", flagged)).toBe("ats_formatting");
    expect(autoFixCategory("free", flagged)).toBeUndefined();
    expect(autoFixCategory("pro", autofixLine)).toBeUndefined();
    const pro = answer(200, { outcome: "draft", change, parts, free_tries_left: null });
    await requestAutoFix("scan1", "c0l0", { category: autoFixCategory("pro", flagged) }, pro);
    expect(sent(pro).body).toEqual({ category: "ats_formatting" });
    const free = answer(200, { outcome: "draft", change, parts, free_tries_left: 1 });
    await requestAutoFix("scan1", "c0l0", { category: autoFixCategory("free", flagged) }, free);
    expect(sent(free).body).toEqual({});
  });

  it("a date or section name fix has no Try another version, on PRO and on Free", () => {
    for (const issue of [
      "date_format_inconsistent",
      "date_ambiguous",
      "section_name_nonstandard",
    ] as const) {
      const line = { ...flagged, issue };
      expect(fixedInCode(line)).toBe(true);
      expect(popup({ kind: "draft", change, freeTriesLeft: null }, "pro", line)).not.toContain(
        text.draft.tryAnother,
      );
      const free = popup({ kind: "draft", change, freeTriesLeft: 1 }, "free", line);
      expect(free).not.toContain(text.draft.tryAnother);
      expect(free).not.toContain("1 free try left");
      expect(free).toContain(text.draft.use);
    }
  });

  it("a draft written by the AI still has Try another version", () => {
    const line = {
      ...flagged,
      issue: "duty_not_result" as const,
      category: "impact_achievements" as const,
    };
    expect(fixedInCode(line)).toBe(false);
    expect(popup({ kind: "draft", change, freeTriesLeft: null }, "pro", line)).toContain(
      text.draft.tryAnother,
    );
    expect(popup({ kind: "draft", change, freeTriesLeft: 1 }, "free", line)).toContain(
      "1 free try left",
    );
    // A line to tailor has no issue: its drafts come from the AI.
    expect(fixedInCode(autofixLine)).toBe(false);
  });
});

describe("C4 drafts", () => {
  it("Free with one try left: Try another version and 1 free try left", () => {
    const html = popup({ kind: "draft", change, freeTriesLeft: 1 }, "free");
    expect(html).toContain(text.draft.title);
    expect(html).toContain(change.original_text);
    expect(html).toContain(change.draft_text);
    expect(html).toContain(text.draft.fromCv);
    expect(html).toContain(text.draft.tryAnother);
    expect(html).toContain("1 free try left");
  });

  it("the last draft: no other version, and No free tries left", () => {
    const html = popup({ kind: "draft", change, freeTriesLeft: 0 }, "free");
    expect(html).not.toContain(text.draft.tryAnother);
    expect(html).toContain(text.draft.noTriesLeft);
  });

  it("PRO: another version with no count", () => {
    const html = popup({ kind: "draft", change, freeTriesLeft: null });
    expect(html).toContain(text.draft.tryAnother);
    expect(html).not.toContain("free try");
  });

  it("Use this version: the approve request, then the card and CV show the new text", async () => {
    const fetchFn = answer(200, {
      change: { ...change, status: "approved", in_working_copy: true },
    });
    await respondAutoFix("scan1", "c0l0", "ch1", "approve", fetchFn);
    expect(sent(fetchFn)).toEqual({
      path: "/api/scan/scan1/autofix/c0l0/respond",
      method: "POST",
      body: { change_id: "ch1", decision: "approve" },
    });
    // The category of the card it was approved from goes with it.
    const copy = withApproved([], change, "impact_achievements");
    expect(copy).toEqual([
      {
        change_id: "ch1",
        line_id: "c0l0",
        source: "autofix",
        placement: null,
        category: "impact_achievements",
        keyword: null,
        text: change.draft_text,
      },
    ]);
    const card = renderToStaticMarkup(
      createElement(LineCard, {
        line: autofixLine,
        reason: "Reason.",
        pressed: false,
        describedBy: "x",
        onSelect: () => undefined,
        changedText: change.draft_text,
        button: "ready",
        onAutoFix: () => undefined,
      }),
    );
    expect(card).toContain(change.draft_text);
    expect(card).toContain(results.middleDetail.updated);
    expect(card).not.toContain("Reason.");
    expect(card).not.toContain(results.middleDetail.autofix);
    const cv = renderToStaticMarkup(
      createElement(CvPage, {
        cv: result("free").cv,
        highlight: "flagged",
        activeLine: undefined,
        changed: changedLines(copy),
      }),
    );
    expect(cv).toContain(change.draft_text);
    expect(cv).not.toContain(change.original_text);
    expect(cv.match(/data-changed="true"/g)).toHaveLength(1);
  });
});

describe("C5 question: what fits the flag", () => {
  const withIssue = (issue: FlaggedLine["issue"]): AutoFixLine => ({ ...autofixLine, issue });
  const question = { kind: "question" as const, question: "What is it?" };
  const placeholderOf = (line: AutoFixLine) =>
    /placeholder="([^"]*)"/.exec(popup(question, "pro", line))?.[1];

  it("asks for an address, a detail or a result, as the flag needs", () => {
    expect(placeholderOf(withIssue("link_without_address"))).toBe(text.question.placeholder.link);
    expect(text.question.placeholder.link).toBe("yourname.com");
    for (const issue of [
      "contact_details_unclear",
      "role_details_missing",
      "unusual_symbols",
      "layout_not_machine_readable",
      "date_ambiguous",
      "section_name_nonstandard",
    ] as const) {
      expect(placeholderOf(withIssue(issue)), issue).toBe("Type it here");
    }
    for (const issue of ["duty_not_result", "no_numbers", "vague_claim", "no_ownership"] as const) {
      expect(placeholderOf(withIssue(issue)), issue).toBe("Add the real result");
    }
    // A line to tailor has no issue: the plain prompt.
    expect(placeholderOf(autofixLine)).toBe("Type it here");
  });

  it("I don't know leads to Magic Write after a result flag, never after an ATS flag", () => {
    expect(dontKnowOffersMagicWrite(withIssue("duty_not_result"))).toBe(true);
    expect(dontKnowOffersMagicWrite(withIssue("no_numbers"))).toBe(true);
    for (const issue of [
      "link_without_address",
      "contact_details_unclear",
      "role_details_missing",
      "unusual_symbols",
      "layout_not_machine_readable",
      "date_format_inconsistent",
      "date_ambiguous",
      "section_name_nonstandard",
    ] as const) {
      expect(dontKnowOffersMagicWrite(withIssue(issue)), issue).toBe(false);
    }
    const dontKnow = getContent("app/autofix").dontKnow;
    const render = (dontKnowMagicWrite: boolean) =>
      renderToStaticMarkup(
        createElement(Results, {
          result: result("pro"),
          autofix: context({ dontKnow: true, dontKnowMagicWrite }),
        }),
      ).replaceAll("&#x27;", "'");
    const afterResult = render(true);
    expect(afterResult).toContain(dontKnow.title);
    expect(afterResult).toContain(dontKnow.seeHow);
    const afterAts = render(false);
    expect(afterAts).toContain(dontKnow.title);
    expect(afterAts).not.toContain(dontKnow.magicWrite);
    expect(afterAts).not.toContain(dontKnow.seeHow);
  });

  it("the one-line note centres its close on the line; the note with the hint keeps it at the top", () => {
    const render = (dontKnowMagicWrite: boolean) =>
      renderToStaticMarkup(
        createElement(Results, {
          result: result("pro"),
          autofix: context({ dontKnow: true, dontKnowMagicWrite }),
        }),
      );
    expect(render(false)).toMatch(
      /role="status"><div id="autofix-dont-know-note" class="[^"]*dontKnowSingle/,
    );
    expect(render(true)).not.toContain("dontKnowSingle");
    const css = readFileSync(join(ROOT, "components", "results", "autofix.module.css"), "utf8");
    const rule = css.slice(css.indexOf(".dontKnowSingle .dontKnowClose {"));
    const centred = rule.slice(0, rule.indexOf("}"));
    expect(centred).toContain("top: 50%;");
    expect(centred).toContain("transform: translateY(-50%);");
  });
});

describe("the I don't know note comes into view", () => {
  it("is scrolled into view as needed, focus goes back without scrolling, and never to the note", () => {
    const order: string[] = [];
    const noteFocus = vi.fn();
    const note = {
      scrollIntoView: vi.fn(() => order.push("scroll")),
      focus: noteFocus,
    };
    const lineButton = { focus: vi.fn(() => order.push("focus")) };
    showNoteKeepingFocus(note, lineButton, false);
    expect(lineButton.focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(note.scrollIntoView).toHaveBeenCalledWith({ block: "nearest", behavior: "smooth" });
    expect(order).toEqual(["focus", "scroll"]);
    expect(noteFocus).not.toHaveBeenCalled();
    // Reduced motion jumps.
    showNoteKeepingFocus(note, lineButton, true);
    expect(note.scrollIntoView).toHaveBeenLastCalledWith({ block: "nearest", behavior: "auto" });
  });

  it("sits in a live region that is always on the page, so it is announced when it appears", () => {
    const render = (dontKnow: boolean) =>
      renderToStaticMarkup(
        createElement(Results, { result: result("pro"), autofix: context({ dontKnow }) }),
      );
    expect(render(false)).toContain('<div role="status"></div>');
    expect(render(true)).toMatch(/<div role="status"><div id="autofix-dont-know-note"/);
  });
});

describe("C5 question", () => {
  it("shows the question with one box, and the button stays off until something is typed", () => {
    const html = popup({ kind: "question", question: "What improved because of the work?" });
    expect(html).toContain(text.question.title);
    expect(html).toContain("What improved because of the work?");
    expect(html.match(/<input/g)).toHaveLength(1);
    expect(html).toContain(text.question.helper);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Rewrite with this<\/button>/);
    expect(html).toContain(text.question.dontKnow);
  });

  it("sends the answer as the one fact; a first ask sends no fact", async () => {
    const draft = answer(200, { outcome: "draft", change, parts, free_tries_left: null });
    await requestAutoFix("scan1", "c0l0", { facts: ["Cut support tickets by 30%"] }, draft);
    expect(sent(draft)).toEqual({
      path: "/api/scan/scan1/autofix/c0l0",
      method: "POST",
      body: { facts: ["Cut support tickets by 30%"] },
    });
    const first = answer(200, { outcome: "question", line_id: "c0l0", question: "What?" });
    expect(autoFixOutcome(await requestAutoFix("scan1", "c0l0", {}, first))).toEqual({
      kind: "question",
      question: "What?",
    });
    expect(sent(first).body).toEqual({});
  });

  it("I don't know: the note to pick another line, above the lines", () => {
    const html = renderToStaticMarkup(
      createElement(Results, { result: result("pro"), autofix: context({ dontKnow: true }) }),
    );
    expect(html).toContain(text.dontKnow.title);
  });
});

describe("draft first (18 Dec), until the blank fields are built", () => {
  it("a draft with blanks falls back to C6, and on Free says the try was used", () => {
    const free = autoFixOutcome({
      kind: "ok",
      data: { outcome: "draft", change: withBlanks, parts: blankParts, free_tries_left: 1 },
    });
    expect(free).toEqual({ kind: "failed", trySpent: true });
    const pro = autoFixOutcome({
      kind: "ok",
      data: { outcome: "draft", change: withBlanks, parts: blankParts, free_tries_left: null },
    });
    expect(pro).toEqual({ kind: "failed", trySpent: false });
    // C6 on Free never says the try was kept when the server counted it.
    const page = popup({ kind: "failed", trySpent: true }, "free");
    expect(page).toContain(text.failed.heading);
    expect(page).not.toContain(text.failed.freeTry);
    expect(page).not.toContain("By how much?");
  });

  it("kept_original is C6 with the try kept, and the server's message is not shown", () => {
    const kept = autoFixOutcome({
      kind: "ok",
      data: { outcome: "kept_original", line_id: "c0l0", message: "Kept.", can_add_fact: true },
    });
    expect(kept).toEqual({ kind: "failed", trySpent: false });
    const page = popup({ kind: "failed", trySpent: false }, "free");
    expect(page).toContain(text.failed.freeTry);
    expect(page).not.toContain("Kept.");
  });

  it("only a draft with its whole line can be approved", () => {
    expect(readyChange(withBlanks)).toBeUndefined();
    expect(readyChange(change)).toEqual(change);
    expect(getContent("shared/errors").byCode.draft_has_blanks).not.toMatch(/[:;\u2014]/);
    expect(getContent("shared/errors").byCode.autofix_add_fact_used).not.toMatch(/[:;\u2014]/);
  });

  it("sends add_fact, the answers by blank id, a skip, and reads the lines' state", async () => {
    const draft = answer(200, { outcome: "draft", change, parts, free_tries_left: null });
    await requestAutoFix("scan1", "c0l0", { addFact: true }, draft);
    expect(sent(draft).body).toEqual({ add_fact: true });

    const filled = answer(200, { outcome: "draft", change, parts, free_tries_left: null });
    const result = await answerAutoFixBlanks(
      "scan1",
      "c0l0",
      "ch1",
      [
        { blank_id: "b1", type: "choice", value: "20%" },
        { blank_id: "b2", type: "not_sure" },
      ],
      filled,
    );
    expect(result.kind).toBe("ok");
    expect(sent(filled)).toEqual({
      path: "/api/scan/scan1/autofix/c0l0/answers",
      method: "POST",
      body: {
        change_id: "ch1",
        answers: [
          { blank_id: "b1", type: "choice", value: "20%" },
          { blank_id: "b2", type: "not_sure" },
        ],
      },
    });

    const skip = answer(200, { line_id: "c0l0", skipped: true });
    expect((await skipAutoFixLine("scan1", "c0l0", skip)).kind).toBe("ok");
    expect(sent(skip)).toMatchObject({ path: "/api/scan/scan1/autofix/c0l0/skip", method: "POST" });

    const state = { lines: [{ line_id: "c0l0", asked: true, skipped: false, can_add_fact: true }] };
    const lines = answer(200, state);
    expect(await autoFixLines("scan1", lines)).toEqual({ kind: "ok", data: state });
    expect(sent(lines)).toMatchObject({ path: "/api/scan/scan1/autofix/lines", method: "GET" });
  });
});

describe("C6 failed", () => {
  it("Free says the try was not used; PRO does not mention it", () => {
    const free = popup({ kind: "failed" }, "free");
    expect(free).toContain(text.failed.heading);
    expect(free).toContain(text.failed.freeTry);
    expect(free).toContain(autofixLine.text);
    expect(free).toContain(text.failed.tryAgain);
    expect(popup({ kind: "failed" }, "pro")).not.toContain(text.failed.freeTry);
  });
});

describe("Changes made and Undo", () => {
  const copy: WorkingCopyChange[] = [
    {
      change_id: "ch1",
      line_id: "c0l0",
      source: "autofix",
      placement: null,
      category: null,
      keyword: null,
      text: "Rewritten line 0.",
    },
  ];

  it("lists each change with its original line and Undo, or the empty state", () => {
    const lines = new Map([["c0l0", { lineId: "c0l0", meta: "Experience", text: "Line 0." }]]);
    const props = {
      scanSessionId: "scan1",
      lines,
      onUndone: () => undefined,
      onClose: () => undefined,
    };
    const html = renderToStaticMarkup(createElement(ChangesMadePopup, { ...props, changes: copy }));
    expect(html).toContain("AutoFix · Experience");
    expect(html).toContain("Line 0.");
    expect(html).toContain("Rewritten line 0.");
    expect(html).toContain(`<span>${results.changesMade.undo}</span>`);
    const empty = renderToStaticMarkup(createElement(ChangesMadePopup, { ...props, changes: [] }));
    expect(empty).toContain(results.changesMade.empty);
  });

  it("Undo: one request for the change, then the line shows its original text", async () => {
    const fetchFn = answer(200, {
      change: { ...change, status: "approved", in_working_copy: false },
    });
    await undoChange("scan1", "ch1", fetchFn);
    expect(sent(fetchFn)).toEqual({
      path: "/api/scan/scan1/changes/ch1/undo",
      method: "POST",
      body: undefined,
    });
    expect(withoutChange(copy, "ch1")).toEqual([]);
  });
});

describe("C1 PRO and the ATS line", () => {
  const job: ScoredJobResult = {
    scan_type: "smart_target",
    scan_session_id: "scan2",
    status: "done",
    failure: null,
    career_level_used: "mid",
    relevancy_score: 72,
    summary: null,
    keyword_groups: [],
    missing_locked: false,
    job_description: "We are hiring a product designer.",
    tailor_groups: [
      {
        group: "hard_skills",
        line_count: 1,
        locked: false,
        lines: [{ line_id: "c0l0", reason: "Why.", autofixable: true }],
      },
    ],
    cv: result("pro").cv,
    working_copy: [],
    autofix_trial_used: false,
    retry_after: null,
  };

  it("PRO gets AutoFix on the lines to tailor and Changes made; Free gets neither", () => {
    const pro = renderToStaticMarkup(
      createElement(JobResults, { result: job, autofix: context({}) }),
    );
    expect(pro).toContain('data-autofix="ready"');
    expect(pro).toContain(results.leftRail.changesMade);
    const free = renderToStaticMarkup(
      createElement(JobResults, { result: job, autofix: context({ plan: "free" }) }),
    );
    expect(free).not.toContain(results.middleDetail.autofix);
    expect(free).not.toContain(results.leftRail.changesMade);
  });

  it("a result with working_copy shows the change on the card and in the CV after load", () => {
    const html = renderToStaticMarkup(
      createElement(ReadyJobResults, {
        scanSessionId: "scan2",
        result: {
          ...job,
          working_copy: [
            {
              change_id: "ch9",
              line_id: "c0l0",
              source: "autofix",
              placement: null,
              category: null,
              keyword: null,
              text: "Saved rewrite of line 0.",
            },
          ],
        },
        viewer: { kind: "signedIn", user: user("pro") },
      }),
    );
    // The card shows the approved text, and the CV panel shows it in place of the line.
    expect(html).toContain(results.middleDetail.updated);
    expect(html.match(/Saved rewrite of line 0./g)).toHaveLength(2);
    expect(html.match(/data-changed="true"/g)).toHaveLength(1);
    expect(html).not.toContain("Line 0 of category 0.");
    expect(html).toContain(results.leftRail.changesMade);
  });

  it("says how an ATS reads the CV above the CV on both results pages", () => {
    const line = results.cvPanel.atsReads;
    expect(renderToStaticMarkup(createElement(JobResults, { result: job }))).toContain(line);
    expect(renderToStaticMarkup(createElement(Results, { result: result("free") }))).toContain(
      line,
    );
  });
});

describe("line text stays in the AutoFix requests (PRD Section 19)", () => {
  it("is never logged, stored in the browser or sent to analytics", () => {
    for (const file of [
      join(ROOT, "components", "results", "AutoFix.tsx"),
      join(ROOT, "lib", "scan", "autofix.ts"),
    ]) {
      expect(readFileSync(file, "utf8")).not.toMatch(
        /console\.|localStorage|sessionStorage|from "[^"]*(analytics|observability)[^"]*"/,
      );
    }
  });
});

describe("C5 link boxes (link_without_address)", () => {
  const fields = [
    { key: "linkedin" as const, label: "LinkedIn" },
    { key: "behance" as const, label: "Behance" },
  ];
  const linkLine: AutoFixLine = { ...autofixLine, issue: "link_without_address" };
  const linkQuestion = { kind: "question" as const, question: "Add the addresses.", fields };
  const render = (extra: Partial<Parameters<typeof AutoFixPopup>[0]> = {}) =>
    renderToStaticMarkup(
      createElement(AutoFixPopup, {
        scanSessionId: "scan1",
        line: linkLine,
        plan: "pro",
        confirmFirst: false,
        onDraftShown: () => undefined,
        onTrialUsed: () => undefined,
        onApproved: () => undefined,
        onDontKnow: () => undefined,
        onClose: () => undefined,
        initialStep: linkQuestion,
        ...extra,
      }),
    ).replaceAll("&#x27;", "'");

  it("shows one labeled box per field, each hinting an address, with the button off until one is filled", () => {
    const html = render();
    expect(html.match(/<input/g)).toHaveLength(2);
    expect(html).toMatch(/<label[^>]*for="autofix-link-linkedin"[^>]*>LinkedIn<\/label>/);
    expect(html).toMatch(/<label[^>]*for="autofix-link-behance"[^>]*>Behance<\/label>/);
    expect(html.match(/placeholder="yourname.com"/g)).toHaveLength(2);
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Rewrite with this<\/button>/);
    expect(canSendLinks({})).toBe(false);
    expect(canSendLinks({ linkedin: "  " })).toBe(false);
    expect(canSendLinks({ behance: "behance.net/ada" })).toBe(true);
    const filled = render({ initialLinks: { behance: "behance.net/ada" } });
    expect(filled).not.toMatch(/disabled=""[^>]*>Rewrite with this/);
  });

  it("sends the addresses keyed by field, leaving empty boxes out", async () => {
    expect(filledLinks({ linkedin: " linkedin.com/in/ada ", behance: "" })).toEqual({
      linkedin: "linkedin.com/in/ada",
    });
    const fetchFn = answer(200, { outcome: "draft", change, parts, free_tries_left: null });
    await requestAutoFix(
      "scan1",
      "c0l0",
      {
        links: filledLinks({ linkedin: "linkedin.com/in/ada", behance: "" }),
        category: "ats_formatting",
      },
      fetchFn,
    );
    expect(sent(fetchFn).body).toEqual({
      links: { linkedin: "linkedin.com/in/ada" },
      category: "ats_formatting",
    });
    const asked = answer(200, { outcome: "question", line_id: "c0l0", question: "Q?", fields });
    expect(autoFixOutcome(await requestAutoFix("scan1", "c0l0", {}, asked))).toEqual({
      kind: "question",
      question: "Q?",
      fields,
    });
  });

  it("shows the server's message under the box it names, keeping what was typed", async () => {
    const refused = answer(400, {
      code: "autofix_link_invalid",
      message: "x",
      field: "behance",
    });
    const outcome = autoFixOutcome(
      await requestAutoFix("scan1", "c0l0", { links: { behance: "nope" } }, refused),
    );
    expect(outcome).toEqual({
      kind: "linkError",
      field: "behance",
      message: getContent("shared/errors").byCode.autofix_link_invalid,
    });
    const html = render({
      initialLinks: { linkedin: "linkedin.com/in/ada", behance: "nope" },
      initialLinkError: { field: "behance", message: "That doesn't look like a web address." },
    });
    expect(html).toContain('value="linkedin.com/in/ada"');
    expect(html).toContain('value="nope"');
    // The message sits right after the Behance box, not the LinkedIn one.
    const behanceBox = html.indexOf('id="autofix-link-behance"');
    const message = html.indexOf('id="autofix-link-behance-error"');
    expect(message).toBeGreaterThan(behanceBox);
    expect(html).toMatch(/id="autofix-link-behance"[^>]*aria-invalid="true"/);
    expect(html).not.toContain("autofix-link-linkedin-error");
  });

  it("a link draft is made by code, so it has no Try another version", () => {
    expect(fixedInCode(linkLine)).toBe(true);
    const html = render({ initialStep: { kind: "draft", change, freeTriesLeft: null } });
    expect(html).not.toContain(text.draft.tryAnother);
  });
});

describe("the issue count follows the approved AutoFix changes", () => {
  const rowsOf = (copy: WorkingCopyChange[]) => {
    const data = result("pro");
    const ctx = context({
      fixed: fixedByCategory(copy),
      changed: changedLines(copy),
    });
    return shownRows(categoryRows(data), data, ctx).map((row) => row.flaggedCount);
  };
  const fix = (
    id: string,
    line: string,
    category: WorkingCopyChange["category"],
  ): WorkingCopyChange => ({
    change_id: id,
    line_id: line,
    source: "autofix",
    text: "Fixed.",
    placement: null,
    category,
    keyword: null,
  });

  it("goes down by one in the change's category, and back after Undo", () => {
    const before = rowsOf([]);
    expect(before).toEqual([2, 2, 2, 2]);
    const one = [fix("a", "c0l0", "impact_achievements")];
    expect(rowsOf(one)).toEqual([1, 2, 2, 2]);
    // Another category's line fixed under Brevity: only Brevity goes down.
    expect(rowsOf([...one, fix("b", "c1l0", "brevity_style")])).toEqual([1, 1, 2, 2]);
    // Undo takes the change out of the working copy, so the count comes back.
    expect(rowsOf(withoutChange(one, "a"))).toEqual(before);
  });

  it("a change with no category, or a Magic Write bullet, changes no count", () => {
    expect(rowsOf([fix("a", "c0l0", null)])).toEqual([2, 2, 2, 2]);
    const bullet: WorkingCopyChange = {
      change_id: "m",
      line_id: "m",
      source: "magic_write",
      text: "New.",
      placement: { entry_id: "x", after_line_id: "c0l1" },
      category: null,
      keyword: null,
    };
    expect(rowsOf([bullet])).toEqual([2, 2, 2, 2]);
  });

  it("never goes below the lines still flagged, and leaves the score alone", () => {
    expect(shownIssueCount(2, 2, 0)).toBe(0);
    expect(shownIssueCount(5, 4, 3)).toBe(3);
    expect(shownIssueCount(1, 3, 0)).toBe(0);
    const data = result("pro");
    const rows = shownRows(
      categoryRows(data),
      data,
      context({
        fixed: fixedByCategory([fix("a", "c0l0", "impact_achievements")]),
        changed: new Map([["c0l0", "Fixed."]]),
      }),
    );
    expect(rows[0]?.score).toBe(categoryRows(data)[0]?.score);
  });
});
