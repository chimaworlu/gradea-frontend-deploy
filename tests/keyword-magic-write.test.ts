import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { MagicWritePopup, type MagicWriteStep } from "../components/results/MagicWrite";
import type { FitPlace, MagicWriteChange, PlacementTarget } from "../lib/api/shared";
import { getContent } from "../lib/content";
import {
  magicWriteBody,
  requestMagicWrite,
  type MagicWriteAnswers,
  type MagicWriteStart,
} from "../lib/scan/magic-write";

// C2 Missing, Magic Write form: "Add with Magic Write" on a picked role or project opens the
// short form, then the C8 draft as usual.

const text = getContent("app/magic-write");
const html = (markup: string) => markup.replaceAll("&#x27;", "'").replaceAll("&quot;", '"');
const ROOT = join(__dirname, "..");

const role: FitPlace = {
  id: "role-x1",
  label: "Your role at EverTry",
  kind: "role",
  section_name: null,
  line_id: null,
  entry_id: "x1",
  best_fit: true,
};
const project: FitPlace = {
  ...role,
  id: "project-x2",
  label: "Your project UXLens AI",
  kind: "project",
  entry_id: "x2",
};
const fromKeyword = (place: FitPlace): MagicWriteStart => ({
  entryPoint: "missing_keyword",
  keyword: "Figma variables",
  place,
});

const empty: MagicWriteAnswers = { what: "", when: "", scale: "", outcome: "" };

function render(start: MagicWriteStart, step?: MagicWriteStep, answers = empty): string {
  return html(
    renderToStaticMarkup(
      createElement(MagicWritePopup, {
        scanSessionId: "scan1",
        start,
        onApproved: () => undefined,
        onClose: () => undefined,
        initialStep: step,
        initialAnswers: answers,
      }),
    ),
  );
}

describe("the short form", () => {
  it("shows the keyword, the place it is added to and the role question", () => {
    const form = render(fromKeyword(role));
    expect(form).toContain('id="magic-write-title" class="');
    expect(form).toContain(">Figma variables</h2>");
    expect(form).toContain("Adding to your role at EverTry");
    expect(form).toContain("What did you do with Figma variables in this role?");
    expect(form).toContain(text.keywordForm.whatPlaceholder);
    expect(form).toContain(text.keywordForm.outcome);
    expect(form).toContain(text.keywordForm.outcomePlaceholder);
    expect(form).toContain(text.keywordForm.onlyIfTrue);
    expect(form).toContain(`>${text.keywordForm.cancel}</button>`);
    // The first answer has several lines; there is no "when" box (the entry has the dates).
    expect(form).toMatch(/<textarea[^>]*id="magic-write-what"/);
    expect(form).not.toContain('id="magic-write-when"');
    expect(form).not.toContain(text.form.when);
  });

  it("says project for a project", () => {
    const form = render(fromKeyword(project));
    expect(form).toContain("Adding to your project UXLens AI");
    expect(form).toContain("What did you do with Figma variables in this project?");
  });

  it("needs an answer to what they did, as the general form does", () => {
    const write = new RegExp(`<button[^>]*disabled=""[^>]*>${text.keywordForm.write}</button>`);
    expect(render(fromKeyword(role))).toMatch(write);
    expect(render(fromKeyword(role), undefined, { ...empty, what: "   " })).toMatch(write);
    expect(
      render(fromKeyword(role), undefined, { ...empty, what: "Built the variables" }),
    ).not.toMatch(write);
    expect(render(fromKeyword(role))).toMatch(/<textarea[^>]*required=""/);
  });
});

describe("the request", () => {
  it("sends missing_keyword, the keyword, the place and only what and outcome", async () => {
    const answers: MagicWriteAnswers = {
      what: " Set up the colour variables ",
      when: "2025",
      scale: "12 screens",
      outcome: " Handoff got faster ",
    };
    const body = magicWriteBody(fromKeyword(role), answers);
    expect(body).toEqual({
      entry_point: "missing_keyword",
      keyword: "Figma variables",
      place_id: "role-x1",
      facts: { what: "Set up the colour variables", outcome: "Handoff got faster" },
    });
    // An empty outcome is left out; no fact is ever made up.
    expect(magicWriteBody(fromKeyword(role), { ...answers, outcome: "  " }).facts).toEqual({
      what: "Set up the colour variables",
    });

    const fetchFn = vi.fn<typeof fetch>(async () => new Response("{}", { status: 500 }));
    await requestMagicWrite("scan1", body, fetchFn);
    const [url, init] = fetchFn.mock.calls[0] ?? [];
    expect(new URL(String(url)).pathname).toBe("/api/scan/scan1/magic-write");
    const sent = JSON.parse(String(init?.body));
    expect(sent.place_id).toBe("role-x1");
    expect(sent.facts).not.toHaveProperty("when");
  });
});

describe("the draft", () => {
  const change: MagicWriteChange = {
    change_id: "mw1",
    draft_text: "Set up Figma variables for colour and spacing.",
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

  it("Where does this go? starts on the picked place, and it can still be changed", () => {
    const draft = render(fromKeyword(project), {
      kind: "draft",
      change,
      placements,
      suggestedEntryId: null,
      replaces: null,
    });
    expect(draft).toMatch(/role="combobox"[^>]*title="UXLens AI"/);
    expect(draft).toContain(">Product Designer, EverTry<");
    expect(draft).toContain(text.draft.suggestedPlace);
    expect(draft).not.toContain(text.draft.suggested);
    expect(draft).not.toMatch(/disabled=""[^>]*>Add to my CV/);
  });
});

describe("other entry points keep the general form", () => {
  it("the rail opens the general C8 form", () => {
    const form = render({ entryPoint: "rail" });
    expect(form).toContain(`>${text.form.title}</h2>`);
    expect(form).toContain(text.form.when);
    expect(form).not.toContain(text.keywordForm.write);
  });

  it("a missing keyword with no picked place keeps the general form", () => {
    const form = render({ entryPoint: "missing_keyword", keyword: "Figma variables" });
    expect(form).toContain(text.form.when);
    expect(form).not.toContain(text.keywordForm.write);
  });

  it("the keyword popup hands its picked place to the short form", () => {
    const hook = readFileSync(join(ROOT, "components", "results", "AutoFix.tsx"), "utf8");
    expect(hook).toMatch(
      /start: \{ entryPoint: "missing_keyword", keyword: magicWrite\.info\.keyword, place \}/,
    );
  });
});
