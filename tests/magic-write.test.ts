import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ChangesMadePopup, type AutoFixContext } from "../components/results/AutoFix";
import { JobResults } from "../components/results/JobResults";
import {
  MagicWriteLockedPopup,
  MagicWritePopup,
  type MagicWriteStep,
} from "../components/results/MagicWrite";
import { MissingKeywordPopup } from "../components/results/KeywordPopups";
import { PlacementPicker } from "../components/results/PlacementPicker";
import { ReadyJobResults, ReadyResults, Results } from "../components/results/ResultsScreen";
import { revealBullet, type RevealDeps } from "../components/results/reveal-bullet";
import type {
  AuthUser,
  FlaggedLine,
  MagicWriteChange,
  PlacementTarget,
  ScanResultResponse,
  WorkingCopyChange,
} from "../lib/api/shared";
import { listboxKey } from "../lib/auth/listbox";
import { getContent } from "../lib/content";
import {
  approveBody,
  approveMagicWrite,
  magicWriteBody,
  magicWriteOutcome,
  magicWritePopupFor,
  placementLabel,
  requestMagicWrite,
  withBullet,
  type MagicWriteAnswers,
} from "../lib/scan/magic-write";
import type { ScoredJobResult } from "../lib/scan/result";

const text = getContent("app/magic-write");
const results = getContent("app/results");
const jobText = getContent("app/job-results");
const ROOT = join(__dirname, "..");

function answer(status: number, body: unknown) {
  return vi.fn<typeof fetch>(async () => new Response(JSON.stringify(body), { status }));
}

/** The path and JSON body of the one request sent. */
function sent(fetchFn: ReturnType<typeof answer>) {
  const [url, init] = fetchFn.mock.calls[0] ?? [];
  const body = typeof init?.body === "string" ? JSON.parse(init.body) : init?.body;
  return { path: new URL(String(url)).pathname, body };
}

/** Markup with apostrophes as written (React escapes them). */
const html = (markup: string) => markup.replaceAll("&#x27;", "'");

const answers: MagicWriteAnswers = {
  what: "Redesigned the checkout flow",
  when: "March to June 2026",
  scale: "",
  outcome: "  ",
};

const change: MagicWriteChange = {
  change_id: "mw1",
  draft_text: "Redesigned the checkout flow (March to June 2026).",
  status: "draft",
  in_working_copy: false,
  placement: null,
  replaced_line_id: null,
};

const placements: PlacementTarget[] = [
  {
    entry_id: "x1",
    section: "experience",
    title: "Product Designer",
    organization: "EverTry",
    start_date: "May 2026",
    end_date: "Present",
  },
  {
    entry_id: "x2",
    section: "projects",
    title: "UXLens AI",
    organization: null,
    start_date: null,
    end_date: null,
  },
];

function popup(step: MagicWriteStep): string {
  return html(
    renderToStaticMarkup(
      createElement(MagicWritePopup, {
        scanSessionId: "scan1",
        start: { entryPoint: "rail" },
        onApproved: () => undefined,
        onClose: () => undefined,
        initialStep: step,
        initialAnswers: answers,
      }),
    ),
  );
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

function line(index: number, issue: FlaggedLine["issue"]): FlaggedLine {
  return {
    line_id: `l${index}`,
    section: "experience",
    index,
    index_in_section: index,
    text: `Line ${index}.`,
    issue,
    reason: `Reason ${index}.`,
    autofixable: true,
  };
}

const cv: ScanResultResponse["cv"] = [
  {
    section: "experience",
    lines: [0, 1, 2].map((n) => ({
      line_id: `l${n}`,
      section: "experience" as const,
      index_in_section: n,
      kind: "bullet" as const,
      text: `Line ${n}.`,
      role: "Product Designer at EverTry",
      flagged: true,
    })),
  },
];

function general(
  plan: "free" | "pro",
  issue: FlaggedLine["issue"],
  workingCopy: WorkingCopyChange[] = [],
): ScanResultResponse {
  const lines = [line(0, issue), line(1, "weak_verb"), line(2, "weak_verb")];
  return {
    scan_session_id: "scan1",
    status: "done",
    failure: null,
    career_level_used: "mid",
    overall_score: 64,
    categories: [
      { category: "impact_achievements", score: 52, flagged_count: 3, locked: false },
      { category: "brevity_style", score: 80, flagged_count: 0, locked: plan === "free" },
      { category: "leadership_growth", score: 80, flagged_count: 0, locked: plan === "free" },
      { category: "ats_formatting", score: 80, flagged_count: 0, locked: plan === "free" },
    ],
    line_detail: {
      status: "done",
      category: "impact_achievements",
      lines,
      summary: null,
      file_issues: [],
      categories: [{ category: "impact_achievements", lines, file_issues: [], summary: null }],
    },
    cv,
    passed_checks: [],
    working_copy: workingCopy,
    autofix_trial_used: false,
    retry_after: null,
  };
}

const bullet: WorkingCopyChange = {
  change_id: "mw9",
  line_id: "b9",
  source: "magic_write",
  text: "Added bullet from facts.",
  placement: { entry_id: "x1", after_line_id: "l1" },
  category: null,
  keyword: null,
};

const pro = { kind: "signedIn" as const, user: user("pro") };
const free = { kind: "signedIn" as const, user: user("free") };

describe("PRO C8 form: the entry point and what goes with it", () => {
  it("sends the facts typed (empty boxes left out) and the entry point", () => {
    expect(magicWriteBody({ entryPoint: "rail" }, answers)).toEqual({
      facts: { what: "Redesigned the checkout flow", when: "March to June 2026" },
      entry_point: "rail",
    });
    expect(magicWriteBody({ entryPoint: "weak_area" }, answers).entry_point).toBe("weak_area");
  });

  it("sends the keyword only from a missing keyword, and the line only from I don't know", () => {
    const keyword = magicWriteBody({ entryPoint: "missing_keyword", keyword: "Figma" }, answers);
    expect(keyword).toMatchObject({ entry_point: "missing_keyword", keyword: "Figma" });
    expect(keyword).not.toHaveProperty("line_id");
    const unknown = magicWriteBody({ entryPoint: "autofix_unknown", lineId: "l1" }, answers);
    expect(unknown).toMatchObject({ entry_point: "autofix_unknown", line_id: "l1" });
    expect(unknown).not.toHaveProperty("keyword");
  });

  it("posts one request to the Magic Write route", async () => {
    const fetchFn = answer(201, { change, placements, suggested_entry_id: "x1", replaces: null });
    const outcome = magicWriteOutcome(
      await requestMagicWrite(
        "scan1",
        magicWriteBody({ entryPoint: "missing_keyword", keyword: "Figma" }, answers),
        fetchFn,
      ),
    );
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(sent(fetchFn)).toEqual({
      path: "/api/scan/scan1/magic-write",
      body: {
        facts: { what: "Redesigned the checkout flow", when: "March to June 2026" },
        entry_point: "missing_keyword",
        keyword: "Figma",
      },
    });
    expect(outcome).toEqual({
      kind: "draft",
      change,
      placements,
      suggestedEntryId: "x1",
      replaces: null,
    });
    expect(magicWriteOutcome({ kind: "error", code: "magic_write_failed" })).toEqual({
      kind: "failed",
    });
  });

  it("shows the four boxes, with Write it off until what they did is typed", () => {
    const filled = popup({ kind: "form" });
    expect(filled.match(/<input/g)).toHaveLength(4);
    expect(filled).toContain(text.form.what);
    expect(filled).toContain(text.form.helper);
    const empty = html(
      renderToStaticMarkup(
        createElement(MagicWritePopup, {
          scanSessionId: "scan1",
          start: { entryPoint: "rail" },
          onApproved: () => undefined,
          onClose: () => undefined,
        }),
      ),
    );
    expect(empty).toMatch(/<button[^>]*disabled=""[^>]*>Write it<\/button>/);
  });

  it("Failed: nothing added, and the answers are kept to try again or edit", () => {
    const failed = popup({ kind: "failed" });
    expect(failed).toContain(text.failed.heading);
    expect(failed).toContain(text.failed.body);
    expect(failed).toContain(text.failed.tryAgain);
    expect(failed).toContain(text.failed.editAnswers);
  });
});

describe("C8 draft: approve needs a place", () => {
  it("preselects the suggested entry, with its note, and Add to my CV on", () => {
    const draft = popup({
      kind: "draft",
      change,
      placements,
      suggestedEntryId: "x1",
      replaces: null,
    });
    expect(draft).toContain(change.draft_text);
    // The picker shows the suggested place on the field, and marks it chosen in the list.
    expect(draft).toMatch(/role="combobox"[^>]*title="Product Designer, EverTry"/);
    expect(draft).toMatch(/aria-selected="true"[^>]*title="Product Designer, EverTry"/);
    expect(draft).toContain(">UXLens AI<");
    expect(draft).toContain(text.draft.suggested);
    expect(draft).not.toContain(text.draft.choose);
    expect(draft).not.toMatch(/disabled=""[^>]*>Add to my CV/);
    expect(draft).toContain(text.draft.copy);
    expect(draft).toContain(text.draft.tryAnother);
  });

  it("with no suggestion: Choose a job or project, no note, and Add to my CV off", () => {
    const draft = popup({
      kind: "draft",
      change,
      placements,
      suggestedEntryId: null,
      replaces: null,
    });
    expect(draft).toContain(text.draft.choose);
    expect(draft).not.toContain(text.draft.suggested);
    expect(draft).toMatch(/disabled=""[^>]*>Add to my CV/);
  });

  it("with no job or project on the CV: no dropdown, and it can only be copied", () => {
    const draft = popup({
      kind: "draft",
      change,
      placements: [],
      suggestedEntryId: null,
      replaces: null,
    });
    expect(draft).not.toContain("<select");
    expect(draft).toMatch(/disabled=""[^>]*>Add to my CV/);
    expect(draft).toContain(text.draft.copy);
  });

  it("Add to my CV sends the entry and puts the bullet in the working copy", async () => {
    const placed = { ...change, status: "approved" as const, in_working_copy: true };
    const withPlace = { ...placed, placement: { entry_id: "x1", after_line_id: "l1" } };
    const fetchFn = answer(200, { change: withPlace });
    await approveMagicWrite(
      "scan1",
      "mw1",
      approveBody({ mode: "add", entryId: "x1" }, false),
      fetchFn,
    );
    expect(sent(fetchFn)).toEqual({
      path: "/api/scan/scan1/magic-write/mw1/respond",
      body: { decision: "approve", entry_id: "x1" },
    });
    expect(withBullet([], withPlace)).toEqual([
      {
        change_id: "mw1",
        line_id: "mw1",
        source: "magic_write",
        text: change.draft_text,
        placement: { entry_id: "x1", after_line_id: "l1" },
        category: null,
        keyword: null,
      },
    ]);
    // A bullet with no place is never put in the working copy.
    expect(withBullet([], placed)).toEqual([]);
  });
});

describe("Free: C9, and no request at all", () => {
  it("every entry point opens the locked popup on Free, C8 on PRO, nothing for a guest", () => {
    for (const start of [
      { entryPoint: "rail" as const },
      { entryPoint: "weak_area" as const },
      { entryPoint: "autofix_unknown" as const, lineId: "l1" },
    ]) {
      expect(magicWritePopupFor("free", start)).toEqual({ kind: "locked" });
      expect(magicWritePopupFor("pro", start)).toEqual({ kind: "write", start });
      expect(magicWritePopupFor("none", start)).toBeUndefined();
    }
  });

  it("C9 shows the labeled example, Unlock with PRO opening B7, and sends nothing", () => {
    const spy = vi.spyOn(globalThis, "fetch");
    const locked = html(
      renderToStaticMarkup(
        createElement(MagicWriteLockedPopup, {
          onClose: () => undefined,
          onUnlock: () => undefined,
        }),
      ),
    );
    expect(locked).toContain(text.locked.example);
    expect(locked).toContain(text.locked.exampleFacts);
    expect(locked).toContain(text.locked.exampleBullet);
    // Phase 6: Unlock with PRO opens B7 Get PRO; it was switched off before.
    expect(locked).toMatch(/<button[^>]*aria-haspopup="dialog"[^>]*>Unlock with PRO<\/button>/);
    expect(locked).not.toMatch(/<button[^>]*disabled=""[^>]*>Unlock with PRO<\/button>/);
    expect(locked).toContain(text.locked.later);
    expect(spy).not.toHaveBeenCalled();
    spy.mockRestore();
    // The locked popup has no way to send anything.
    const source = readFileSync(join(ROOT, "components", "results", "MagicWrite.tsx"), "utf8");
    const lockedSource = source.slice(source.indexOf("export function MagicWriteLockedPopup"));
    expect(lockedSource.slice(0, lockedSource.indexOf("\n}\n"))).not.toMatch(
      /requestMagicWrite|approveMagicWrite|fetch\(/,
    );
  });

  it("the Free rail shows Magic Write with the PRO tag, and no weak-area card", () => {
    const page = html(
      renderToStaticMarkup(
        createElement(ReadyResults, {
          scanSessionId: "scan1",
          result: general("free", "no_numbers"),
          viewer: free,
        }),
      ),
    );
    expect(page).toMatch(/Magic Write<\/span><span class="[^"]*proTag/);
    expect(page).not.toContain(results.middleDetail.weakArea.title);
  });
});

describe("entry points on PRO", () => {
  it("the weak-area card shows when the category has a no_numbers line", () => {
    const withNumbers = html(
      renderToStaticMarkup(
        createElement(ReadyResults, {
          scanSessionId: "scan1",
          result: general("pro", "no_numbers"),
          viewer: pro,
        }),
      ),
    );
    expect(withNumbers).toContain(results.middleDetail.weakArea.title);
    expect(withNumbers).toContain(results.middleDetail.weakArea.write);
    const without = html(
      renderToStaticMarkup(
        createElement(ReadyResults, {
          scanSessionId: "scan1",
          result: general("pro", "weak_verb"),
          viewer: pro,
        }),
      ),
    );
    expect(without).not.toContain(results.middleDetail.weakArea.title);
  });

  it("I don't know offers Magic Write from that line", () => {
    const context: AutoFixContext = {
      plan: "pro",
      trial: "available",
      changed: new Map(),
      dontKnow: true,
      dontKnowMagicWrite: true,
      changesOpen: false,
      workingCopyCount: 0,
      fixed: new Map(),
      paused: false,
      added: new Map(),
      magicWriteOpen: false,
      start: () => undefined,
      dismissDontKnow: () => undefined,
      openChanges: () => undefined,
      openMagicWrite: () => undefined,
      magicWriteFromDontKnow: () => undefined,
      openKeyword: () => undefined,
      openGetPro: () => undefined,
    };
    const page = html(
      renderToStaticMarkup(
        createElement(Results, { result: general("pro", "weak_verb"), autofix: context }),
      ),
    );
    const autofix = getContent("app/autofix").dontKnow;
    expect(page).toContain(autofix.magicWrite);
    expect(page).toContain(autofix.seeHow);
  });

  it("C1 PRO lists each missing keyword to tap, and the popup leads to Magic Write", () => {
    const job: ScoredJobResult = {
      scan_type: "smart_target",
      scan_session_id: "scan2",
      status: "done",
      failure: null,
      career_level_used: "mid",
      relevancy_score: 72,
      summary: null,
      keyword_groups: [
        {
          group: "hard_skills",
          matched_count: 1,
          missing_count: 1,
          matched: ["Prototyping"],
          missing: [
            {
              keyword: "Figma variables",
              reason: "The job asks for it.",
              jd_quote: null,
              mention_count: 0,
              fit_places: [],
            },
          ],
          matched_details: [
            { keyword: "Prototyping", jd_quote: null, mention_count: 0, cv_quote: null },
          ],
        },
      ],
      missing_locked: false,
      job_description: "We are hiring a product designer.",
      tailor_groups: [],
      cv,
      working_copy: [],
      autofix_trial_used: false,
      retry_after: null,
    };
    const context = {
      plan: "pro" as const,
      trial: "available" as const,
      changed: new Map<string, string>(),
      dontKnow: false,
      dontKnowMagicWrite: false,
      changesOpen: false,
      workingCopyCount: 0,
      fixed: new Map(),
      paused: false,
      added: new Map(),
      magicWriteOpen: false,
      start: () => undefined,
      dismissDontKnow: () => undefined,
      openChanges: () => undefined,
      openMagicWrite: () => undefined,
      magicWriteFromDontKnow: () => undefined,
      openKeyword: () => undefined,
      openGetPro: () => undefined,
    };
    const page = html(
      renderToStaticMarkup(createElement(JobResults, { result: job, autofix: context })),
    );
    expect(page).toContain(jobText.keywordMatch.tapMissing);
    expect(page).toContain(jobText.keywordMatch.missingFromCv);
    expect(page).toContain(">+ Figma variables</button>");
    const keyword = html(
      renderToStaticMarkup(
        createElement(MissingKeywordPopup, {
          scanSessionId: "scan2",
          info: {
            keyword: "Figma variables",
            group: "hard_skills",
            reason: "The job asks for it.",
            jd_quote: null,
            mention_count: 0,
            fit_places: [
              {
                id: "p1",
                label: "Your role at Acme",
                kind: "role",
                section_name: null,
                line_id: null,
                entry_id: "e1",
                best_fit: true,
              },
            ],
          },
          onMagicWrite: () => undefined,
          onAdded: () => undefined,
          onClose: () => undefined,
        }),
      ),
    );
    expect(keyword).toContain("Hard skill · Missing from your CV");
    // The C2 frames show the job's quote and the places, not the server's reason sentence.
    expect(keyword).not.toContain("The job asks for it.");
    expect(keyword).toContain(jobText.keywordPopup.onlyIfTrue);
    expect(keyword).toContain(jobText.keywordPopup.add);
  });
});

describe("an added bullet after a reload", () => {
  it("General: the bullet shows right after its line in the CV, marked as added", () => {
    const page = html(
      renderToStaticMarkup(
        createElement(ReadyResults, {
          scanSessionId: "scan1",
          result: general("pro", "weak_verb", [bullet]),
          viewer: pro,
        }),
      ),
    );
    const cvAt = page.indexOf('id="cv-line-l1"');
    const bulletAt = page.indexOf('id="cv-line-b9"');
    expect(cvAt).toBeGreaterThan(-1);
    expect(bulletAt).toBeGreaterThan(cvAt);
    expect(bulletAt).toBeLessThan(page.indexOf('id="cv-line-l2"'));
    expect(page).toMatch(/id="cv-line-b9"[^>]*data-changed="true"/);
    expect(page).toContain(bullet.text);
  });

  it("Job-specific: the same, from the Job-specific working copy", () => {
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
      tailor_groups: [],
      cv,
      working_copy: [bullet],
      autofix_trial_used: false,
      retry_after: null,
    };
    const page = html(
      renderToStaticMarkup(
        createElement(ReadyJobResults, { scanSessionId: "scan2", result: job, viewer: pro }),
      ),
    );
    expect(page.indexOf('id="cv-line-b9"')).toBeGreaterThan(page.indexOf('id="cv-line-l1"'));
    expect(page).toContain(bullet.text);
  });

  it("Changes made lists it as Magic Write, Added, with Undo", () => {
    const lines = new Map([
      ["l1", { lineId: "l1", meta: "Experience, Product Designer at EverTry", text: "Line 1." }],
    ]);
    const list = html(
      renderToStaticMarkup(
        createElement(ChangesMadePopup, {
          scanSessionId: "scan1",
          changes: [bullet],
          lines,
          onUndone: () => undefined,
          onClose: () => undefined,
        }),
      ),
    );
    expect(list).toContain("Magic Write · Experience, Product Designer at EverTry");
    expect(list).toContain(`>${results.changesMade.added}<`);
    expect(list).not.toContain(`>${results.changesMade.before}<`);
    expect(list).toContain(bullet.text);
    expect(list).toContain(`<span>${results.changesMade.undo}</span>`);
  });
});

describe("facts stay in the Magic Write requests (PRD Section 19)", () => {
  it("are never logged, stored in the browser or sent to analytics", () => {
    for (const file of [
      join(ROOT, "components", "results", "MagicWrite.tsx"),
      join(ROOT, "lib", "scan", "magic-write.ts"),
    ]) {
      expect(readFileSync(file, "utf8")).not.toMatch(
        /console\.|localStorage|sessionStorage|from "[^"]*(analytics|observability)[^"]*"/,
      );
    }
  });
});

describe("the placement picker (C8 Where does this go?)", () => {
  const long: PlacementTarget = {
    entry_id: "x3",
    section: "projects",
    title: "Merit MFB",
    organization: "African Digital Banking App & Software Platform for Small Businesses",
    start_date: null,
    end_date: null,
  };
  const targets = [...placements, long];
  const labels = targets.map((target) => placementLabel(target));

  function picker(value: string): string {
    return html(
      renderToStaticMarkup(
        createElement(PlacementPicker, {
          id: "where",
          labelId: "where-label",
          placements: targets,
          value,
          placeholder: text.draft.choose,
          onValueChange: () => undefined,
        }),
      ),
    );
  }

  it("is the career level picker's combobox and listbox, with the chosen row marked", () => {
    const markup = picker("x2");
    expect(markup).toMatch(/<button[^>]*role="combobox"[^>]*aria-haspopup="listbox"/);
    expect(markup).toContain('role="listbox"');
    expect(markup.match(/role="option"/g)).toHaveLength(3);
    expect(markup).toMatch(/aria-selected="true"[^>]*title="UXLens AI"/);
    // No native select, so no system highlight or font.
    expect(markup).not.toContain("<select");
  });

  it("shows Choose a job or project when nothing is picked, and it is not a row to pick", () => {
    const markup = picker("");
    expect(markup).toContain(`>${text.draft.choose}<`);
    expect(markup).not.toMatch(/role="option"[^>]*>[^<]*Choose a job or project/);
    expect(markup).not.toContain('aria-selected="true"');
  });

  it("by keyboard: opens on the chosen row, moves, jumps, picks with Enter, Escape keeps it", () => {
    const chosen = 0;
    const opened = listboxKey({ open: false, active: -1 }, { key: "ArrowDown" }, chosen, labels);
    expect(opened).toMatchObject({ open: true, active: 0 });
    const down = listboxKey(opened, { key: "ArrowDown" }, chosen, labels);
    expect(down.active).toBe(1);
    expect(listboxKey(down, { key: "End" }, chosen, labels).active).toBe(2);
    expect(listboxKey(down, { key: "Home" }, chosen, labels).active).toBe(0);
    expect(listboxKey(down, { key: "Enter" }, chosen, labels)).toMatchObject({
      open: false,
      choose: 1,
    });
    const escape = listboxKey(down, { key: "Escape" }, chosen, labels);
    expect(escape).toMatchObject({ open: false, handled: true });
    expect(escape.choose).toBeUndefined();
    // A letter jumps to the next name starting with it.
    expect(listboxKey(opened, { key: "m" }, chosen, labels).active).toBe(2);
  });

  it("a long name is cut on the field with its full name as the title, and wraps in the list", () => {
    const markup = picker("x3");
    const full = placementLabel(long);
    expect(markup).toMatch(new RegExp(`role="combobox"[^>]*title="${full.replace("&", "&amp;")}"`));
    const css = readFileSync(join(ROOT, "components", "results", "magic-write.module.css"), "utf8");
    const rule = (name: string) =>
      css.slice(css.indexOf(`.${name} {`), css.indexOf("}", css.indexOf(`.${name} {`)));
    expect(rule("placementValue")).toContain("text-overflow: ellipsis");
    expect(rule("placementValue")).toContain("white-space: nowrap");
    expect(rule("placementOptionText")).toContain("line-clamp: 2");
    expect(rule("placementOptionText")).toContain("overflow-wrap: anywhere");
  });
});

describe("the new bullet comes into view after Add to my CV", () => {
  type Rect = { top: number; bottom: number; height: number };
  function stand(bulletRect: Rect, panelRect: Rect) {
    const scrollIntoView = vi.fn();
    const panel = { getBoundingClientRect: () => panelRect };
    const bullet = {
      getBoundingClientRect: () => bulletRect,
      scrollIntoView,
      closest: () => panel,
    };
    return { bullet, panel, scrollIntoView };
  }
  const deps = (over: Partial<RevealDeps> = {}): RevealDeps => ({
    reducedMotion: false,
    viewportHeight: 900,
    whenShown: () => () => undefined,
    ...over,
  });
  const reveal = (bullet: ReturnType<typeof stand>["bullet"], d: RevealDeps) =>
    revealBullet(bullet, d);

  it("centres a bullet that is off screen in the panel, gliding", () => {
    const { bullet, scrollIntoView } = stand(
      { top: 1400, bottom: 1440, height: 40 },
      { top: 64, bottom: 900, height: 836 },
    );
    reveal(bullet, deps());
    expect(scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "smooth" });
  });

  it("jumps with reduced motion, and leaves a bullet already in view alone", () => {
    const off = stand(
      { top: 1400, bottom: 1440, height: 40 },
      { top: 64, bottom: 900, height: 836 },
    );
    reveal(off.bullet, deps({ reducedMotion: true }));
    expect(off.scrollIntoView).toHaveBeenCalledWith({ block: "center", behavior: "auto" });
    const seen = stand(
      { top: 400, bottom: 440, height: 40 },
      { top: 64, bottom: 900, height: 836 },
    );
    reveal(seen.bullet, deps());
    expect(seen.scrollIntoView).not.toHaveBeenCalled();
  });

  it("waits while the CV panel is not on screen, then scrolls once it is shown", () => {
    let shown: (() => void) | undefined;
    const below = stand(
      { top: 2400, bottom: 2440, height: 40 },
      { top: 1200, bottom: 3000, height: 1800 },
    );
    reveal(
      below.bullet,
      deps({ whenShown: (_panel, onShown) => ((shown = onShown), () => undefined) }),
    );
    expect(below.scrollIntoView).not.toHaveBeenCalled();
    shown?.();
    expect(below.scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it("only a Magic Write approval asks for it, never an AutoFix one", () => {
    const source = readFileSync(join(ROOT, "components", "results", "AutoFix.tsx"), "utf8");
    // Set by a Magic Write approval and by Add to Skills (C2), and cleared once shown.
    expect(source.match(/revealNext\.current = /g)).toHaveLength(3);
    const approved = source.slice(source.indexOf("<MagicWritePopup"));
    // A bullet that replaced its line (4 Dec) brings that line into view; a new line, itself.
    expect(approved.slice(0, approved.indexOf("/>"))).toContain(
      "revealNext.current = change.replaced_line_id ?? change.change_id",
    );
    const skills = source.slice(source.indexOf("<MissingKeywordPopup"));
    expect(skills.slice(0, skills.indexOf("/>"))).toContain("revealNext.current = answer.line_id");
    const autofix = source.slice(source.indexOf("<AutoFixPopup"));
    expect(autofix.slice(0, autofix.indexOf("/>"))).not.toContain("revealNext");
  });
});
