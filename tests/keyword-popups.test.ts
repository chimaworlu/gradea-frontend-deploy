import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { JobResults } from "../components/results/JobResults";
import { MatchedKeywordPopup, MissingKeywordPopup } from "../components/results/KeywordPopups";
import type { FitPlace, WorkingCopyChange } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { changedLines, problemText } from "../lib/scan/autofix";
import {
  orderedPlaces,
  placeAction,
  requestAddToSkills,
  skillsLineNeedsRefresh,
  withSkillsAdd,
  type MissingKeywordInfo,
} from "../lib/scan/keywords";
import type { ScoredJobResult } from "../lib/scan/result";

const text = getContent("app/job-results").keywordPopup;
const ROOT = join(__dirname, "..");
const html = (markup: string) => markup.replaceAll("&#x27;", "'").replaceAll("&quot;", '"');

function place(changes: Partial<FitPlace>): FitPlace {
  return {
    id: "p1",
    label: "Skills section, Build and tools",
    kind: "skills_group",
    section_name: "Skills",
    line_id: "s1",
    entry_id: null,
    best_fit: false,
    ...changes,
  };
}

const skills = place({ id: "build", best_fit: true });
const design = place({ id: "design", label: "Skills section, Design", line_id: "s2" });
const role = place({
  id: "role",
  label: "Your role at EverTry",
  kind: "role",
  section_name: null,
  line_id: null,
  entry_id: "e1",
});

function missing(changes: Partial<MissingKeywordInfo> = {}): MissingKeywordInfo {
  return {
    keyword: "Figma variables",
    group: "hard_skills",
    reason: "The job asks for it.",
    jd_quote: "Experience with Figma variables and design tokens.",
    mention_count: 2,
    fit_places: [design, role, skills],
    ...changes,
  };
}

const renderMissing = (info: MissingKeywordInfo) =>
  html(
    renderToStaticMarkup(
      createElement(MissingKeywordPopup, {
        scanSessionId: "scan2",
        info,
        onMagicWrite: () => undefined,
        onAdded: () => undefined,
        onClose: () => undefined,
      }),
    ),
  );

describe("C2 Matched", () => {
  it("shows the keyword, its group, the CV and job quotes and the count", () => {
    const page = html(
      renderToStaticMarkup(
        createElement(MatchedKeywordPopup, {
          info: {
            keyword: "Figma",
            group: "titles_certifications_tools",
            detail: {
              keyword: "Figma",
              jd_quote: "Strong Figma skills, from wireframes to prototypes.",
              mention_count: 3,
              cv_quote: { line_id: "l4", text: "Designed onboarding flows in Figma." },
            },
          },
          onClose: () => undefined,
        }),
      ),
    );
    expect(page).toContain('role="dialog"');
    expect(page).toContain(">Figma</h2>");
    expect(page).toContain("Job title, certification or tool · On your CV");
    expect(page).toContain(`>${text.foundOnCv}<`);
    expect(page).toContain("Designed onboarding flows in Figma.");
    expect(page).toContain(`>${text.inJob}<`);
    expect(page).toContain('"Strong Figma skills, from wireframes to prototypes."');
    expect(page).toContain("Mentioned 3 times.");
    expect(page).toContain(`>${text.close}</button>`);
  });

  it("every chip is a button that opens a popup", () => {
    const page = renderToStaticMarkup(createElement(JobResults, { result: freeJob }));
    expect(page).toMatch(
      /<button type="button" class="[^"]*" aria-haspopup="dialog">.*Prototyping<\/button>/,
    );
  });
});

describe("C2 Missing (PRO)", () => {
  it("shows the job's quote, the count and the places, the best fit first and picked", () => {
    const page = renderMissing(missing());
    expect(page).toContain("Hard skill · Missing from your CV");
    expect(page).toContain('"Experience with Figma variables and design tokens."');
    expect(page).toContain("Mentioned 2 times.");
    expect(page).toContain(`>${text.whereFits}</legend>`);
    expect(page).toContain(text.pickWhere);
    expect(page).toContain(`>${text.bestFit}<`);
    // Best fit first, then the server's order, and it is the one picked.
    const at = (label: string) => page.indexOf(label);
    expect(at("Build and tools")).toBeLessThan(at("Skills section, Design"));
    expect(at("Skills section, Design")).toBeLessThan(at("Your role at EverTry"));
    expect(page).toMatch(/checked="" value="build"/);
    expect(page.match(/checked=""/g)).toHaveLength(1);
    expect(page).toContain(text.onlyIfTrue);
  });

  it("the button follows the picked place: a skills place adds it, a role or project uses Magic Write", () => {
    expect(placeAction(skills)).toBe("skills");
    expect(placeAction(place({ kind: "skills_section" }))).toBe("skills");
    expect(placeAction(role)).toBe("magic_write");
    expect(placeAction(place({ kind: "project" }))).toBe("magic_write");
    expect(renderMissing(missing())).toContain(`data-action="skills">${text.addToSkills}</button>`);
    const roleFirst = missing({ fit_places: [{ ...role, best_fit: true }, design] });
    expect(orderedPlaces(roleFirst.fit_places)[0]?.id).toBe("role");
    expect(renderMissing(roleFirst)).toContain(`data-action="magic_write">${text.add}</button>`);
  });
});

describe("missing data is left out, never shown empty", () => {
  it("Matched with no quotes and no mentions: only the title, the group and Close", () => {
    const page = html(
      renderToStaticMarkup(
        createElement(MatchedKeywordPopup, {
          info: {
            keyword: "Fintech",
            group: "industry_language",
            detail: { keyword: "Fintech", jd_quote: null, mention_count: 0, cv_quote: null },
          },
          onClose: () => undefined,
        }),
      ),
    );
    expect(page).not.toContain(text.foundOnCv);
    expect(page).not.toContain(text.inJob);
    expect(page).not.toContain("Mentioned");
    expect(page).toContain(`>${text.close}</button>`);
  });

  it("Missing with no quote, no mentions and no places: no list and no primary button", () => {
    const page = renderMissing(missing({ jd_quote: null, mention_count: 0, fit_places: [] }));
    expect(page).not.toContain(text.inJob);
    expect(page).not.toContain("Mentioned");
    expect(page).not.toContain(text.whereFits);
    expect(page).not.toContain(text.addToSkills);
    expect(page).not.toContain(`>${text.add}<`);
    expect(page).toContain(`>${text.close}</button>`);
  });
});

describe("Free never opens missing keyword details", () => {
  it("no missing chip is drawn, and the hook opens the popup for PRO only", () => {
    const free: AutoFixContext = { ...context, plan: "free" };
    const page = renderToStaticMarkup(
      createElement(JobResults, { result: freeJob, autofix: free }),
    );
    expect(page).not.toContain("+ ");
    expect(page).toContain("2 missing");
    const hook = readFileSync(join(ROOT, "components", "results", "AutoFix.tsx"), "utf8");
    expect(hook).toMatch(/openKeyword: \(info, opener\) => \{\s*if \(plan !== "pro"\) return;/);
  });
});

describe("Add to Skills", () => {
  const answer = {
    added: true,
    change: { change_id: "ch9", line_id: "s1", keyword: "Figma variables", in_working_copy: true },
    line_id: "s1",
    text: "Figma, Framer, Figma variables",
  };

  it("sends the keyword and the place, and the line shows its new text", async () => {
    const fetchFn = vi.fn<typeof fetch>(async () => new Response(JSON.stringify(answer)));
    const result = await requestAddToSkills("scan2", "Figma variables", "build", fetchFn);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(String(url)).toMatch(/\/api\/scan\/scan2\/add-to-skills$/);
    expect(init?.method).toBe("POST");
    expect(JSON.parse(String(init?.body))).toEqual({
      keyword: "Figma variables",
      place_id: "build",
    });
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;

    const earlier: WorkingCopyChange = {
      change_id: "ch1",
      line_id: "s1",
      source: "skills_add",
      text: "Figma, Framer",
      placement: null,
      category: null,
    };
    const copy = withSkillsAdd([earlier], result.data);
    expect(copy.map((item) => item.change_id)).toEqual(["ch1", "ch9"]);
    // Every added word of the line carries the line's whole text now.
    expect(copy.every((item) => item.text === answer.text)).toBe(true);
    expect(changedLines(copy).get("s1")).toBe(answer.text);
    // A line that already had it changes nothing.
    expect(withSkillsAdd([earlier], { ...answer, added: false, change: null })).toEqual([earlier]);
    // Undo of one of two words on a line asks the server for the line again.
    const undone = copy[0];
    expect(undone !== undefined && skillsLineNeedsRefresh(copy, undone)).toBe(true);
  });

  it("an error shows the shared wording", async () => {
    const fetchFn = vi.fn<typeof fetch>(
      async () =>
        new Response(JSON.stringify({ code: "place_not_found", message: "x" }), { status: 400 }),
    );
    const result = await requestAddToSkills("scan2", "Figma variables", "gone", fetchFn);
    expect(result.kind).toBe("error");
    if (result.kind !== "error") return;
    expect(problemText(result)).toBe(getContent("shared/errors").byCode.place_not_found);
  });
});

const context: AutoFixContext = {
  plan: "pro",
  trial: "available",
  changed: new Map(),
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
};

const freeJob: ScoredJobResult = {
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
      missing_count: 2,
      matched: ["Prototyping"],
      missing: [],
      matched_details: [
        { keyword: "Prototyping", jd_quote: null, mention_count: 0, cv_quote: null },
      ],
    },
  ],
  missing_locked: true,
  job_description: null,
  tailor_groups: [],
  cv: [],
  working_copy: [],
  autofix_trial_used: false,
  retry_after: null,
};
