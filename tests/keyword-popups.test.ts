import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { JobResults } from "../components/results/JobResults";
import { MatchedKeywordPopup, MissingKeywordPopup } from "../components/results/KeywordPopups";
import type { FitPlace, WorkingCopyChange } from "../lib/api/shared";
import { getContent, keywordKindLabel } from "../lib/content";
import { changedLines, problemText } from "../lib/scan/autofix";
import {
  orderedPlaces,
  placeAction,
  requestAddToSkills,
  skillsAdditions,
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
    expect(page).toContain("Job title or tool · On your CV");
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
      keyword: "Framer",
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
  openGetPro: () => undefined,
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

describe("short group names in the popups", () => {
  it("each group has its short name", () => {
    expect(keywordKindLabel("hard_skills")).toBe("Hard skill");
    expect(keywordKindLabel("soft_skills")).toBe("Soft skill");
    expect(keywordKindLabel("titles_certifications_tools")).toBe("Job title or tool");
    expect(keywordKindLabel("industry_language")).toBe("Industry term");
    expect(renderMissing(missing())).toContain("Hard skill · Missing from your CV");
  });
});

describe("C2 After Add to Skills", () => {
  const skillsLine = "Build and tools: React, TypeScript";
  const added = `${skillsLine}, Figma variables`;
  const proJob: ScoredJobResult = {
    ...freeJob,
    missing_locked: false,
    keyword_groups: [
      {
        group: "hard_skills",
        matched_count: 1,
        missing_count: 2,
        matched: ["Prototyping"],
        missing: [
          missing({ fit_places: [{ ...skills, line_id: "s1" }] }),
          missing({ keyword: "Wireframing", fit_places: [{ ...skills, line_id: "s1" }] }),
        ],
        matched_details: [
          { keyword: "Prototyping", jd_quote: null, mention_count: 0, cv_quote: null },
        ],
      },
    ],
    cv: [
      {
        section: "skills",
        lines: [
          {
            line_id: "s1",
            section: "skills",
            index_in_section: 0,
            kind: "text",
            text: skillsLine,
            flagged: false,
          },
        ],
      },
    ],
  };
  const change: WorkingCopyChange = {
    change_id: "ch9",
    line_id: "s1",
    source: "skills_add",
    text: added,
    placement: null,
    category: null,
    keyword: "Figma variables",
  };
  const render = (workingCopy: WorkingCopyChange[]) =>
    html(
      renderToStaticMarkup(
        createElement(JobResults, {
          result: { ...proJob, working_copy: workingCopy },
          autofix: {
            ...context,
            changed: changedLines(workingCopy),
            additions: skillsAdditions(workingCopy),
          },
        }),
      ),
    );

  it("the word moves to the matched chips as added, its count goes up, the score does not", () => {
    const before = render([]);
    expect(before).toContain(">1 of 3<");
    expect(before).toContain("+ Figma variables");
    expect(before).not.toContain("data-added-keyword");

    const after = render([change]);
    expect(after).toContain(">2 of 3<");
    expect(after).not.toContain("+ Figma variables");
    expect(after).toContain("+ Wireframing");
    // No text on the chip beyond the word; its name says it was added.
    expect(after).toMatch(
      /aria-label="Figma variables, added by you" data-added-keyword="[^"]*">.*?Figma variables<\/button>/,
    );
    // The score and the headline stay the server's until a re-score.
    expect(after).toContain("You match 1 of 3 keywords");
    expect(after.match(/72%/g)?.length).toBe(before.match(/72%/g)?.length);
    // The skills line takes the soft green tint in the CV panel.
    expect(after).toMatch(/data-changed="true" data-skills="true"/);
  });

  it("Undo puts the chip, the count and the line back", () => {
    const undone = render([]);
    expect(undone).toContain(">1 of 3<");
    expect(undone).toContain("+ Figma variables");
    expect(undone).not.toContain("data-added-keyword");
    expect(undone).not.toContain("data-skills");
  });

  it("reads the added words from the working copy's keyword field", () => {
    // A reload: nothing but the working copy the result sends.
    const reloaded = render([change]);
    expect(reloaded).toContain(">2 of 3<");
    expect(reloaded).toContain('aria-label="Figma variables, added by you"');
    expect(reloaded).toContain("+ Wireframing");

    // Undo of one of two words added to the same line takes back only that chip and count,
    // even while the line's text still has both words.
    const both = `${added}, Wireframing`;
    const first = { ...change, text: both };
    const second: WorkingCopyChange = {
      ...change,
      change_id: "ch10",
      text: both,
      keyword: "Wireframing",
    };
    expect(render([first, second])).toContain(">3 of 3<");
    const afterUndo = render([second]);
    expect(afterUndo).toContain(">2 of 3<");
    expect(afterUndo).toContain("+ Figma variables");
    expect(afterUndo).toContain('aria-label="Wireframing, added by you"');
    expect(afterUndo).not.toContain('aria-label="Figma variables, added by you"');

    // A change with no keyword (AutoFix or Magic Write) adds no chip.
    expect(render([{ ...change, keyword: null }])).toContain("+ Figma variables");
  });

  it("a keyword with another name in the line stays added after a reload", () => {
    // The line says it another way: the change still names the scan's main name.
    const alt: WorkingCopyChange = {
      ...change,
      text: `${skillsLine}, Figma vars`,
      keyword: "Figma variables",
    };
    const reloaded = render([alt]);
    expect(reloaded).toContain(">2 of 3<");
    expect(reloaded).toContain('aria-label="Figma variables, added by you"');
    expect(reloaded).not.toContain("+ Figma variables");
  });

  it("after a re-score the server's matched word is a normal matched chip", () => {
    const rescored: ScoredJobResult = {
      ...proJob,
      keyword_groups: proJob.keyword_groups.map((group) => ({
        ...group,
        matched: [...group.matched, "Figma variables"],
        matched_details: [
          ...group.matched_details,
          { keyword: "Figma variables", jd_quote: null, mention_count: 0, cv_quote: null },
        ],
        missing: group.missing.filter((item) => item.keyword !== "Figma variables"),
      })),
    };
    const page = html(
      renderToStaticMarkup(
        createElement(JobResults, {
          result: rescored,
          autofix: { ...context, additions: skillsAdditions([]) },
        }),
      ),
    );
    expect(page).toContain("Figma variables</button>");
    expect(page).not.toContain("data-added-keyword");
  });

  it("the added keyword popup: added by you, counted after a re-score, the line as it is now", () => {
    const popup = (jd: string | null, count: number) =>
      html(
        renderToStaticMarkup(
          createElement(MatchedKeywordPopup, {
            info: {
              keyword: "Figma variables",
              group: "hard_skills",
              added: true,
              detail: {
                keyword: "Figma variables",
                jd_quote: jd,
                mention_count: count,
                cv_quote: { line_id: "s1", text: added },
              },
            },
            onClose: () => undefined,
          }),
        ),
      );
    const page = popup("Experience with Figma variables and design tokens.", 2);
    expect(page).toContain("Hard skill · Added by you");
    expect(page).toContain(text.countedAfter);
    expect(page).toContain(`>${text.foundOnCv}<`);
    expect(page).toContain(added);
    expect(page).toContain('"Experience with Figma variables and design tokens."');
    expect(page).toContain("Mentioned 2 times.");
    const bare = popup(null, 0);
    expect(bare).not.toContain(text.inJob);
    expect(bare).not.toContain("Mentioned");
    expect(bare).toContain(added);
  });
});
