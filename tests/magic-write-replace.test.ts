import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { ChangesMadePopup } from "../components/results/AutoFix";
import { MagicWritePopup, type MagicWriteStep } from "../components/results/MagicWrite";
import type { MagicWriteChange, PlacementTarget } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { changedLines, fixedByCategory, withoutChange } from "../lib/scan/autofix";
import {
  approveBody,
  approveMagicWrite,
  magicWriteBody,
  magicWriteOutcome,
  withBullet,
  type MagicWriteAnswers,
  type MagicWriteStart,
} from "../lib/scan/magic-write";

// Magic Write from a flagged line replaces it by default (4 Dec, PRD Section 13).

const text = getContent("app/magic-write");
const errors = getContent("shared/errors");
const changesText = getContent("app/results").changesMade;
const ROOT = join(__dirname, "..");
const html = (markup: string) => markup.replaceAll("&#x27;", "'");

const answers: MagicWriteAnswers = {
  what: "Ran the payments migration",
  when: "",
  scale: "40,000 accounts",
  outcome: "",
};
const draft: MagicWriteChange = {
  change_id: "mw1",
  draft_text: "Migrated 40,000 accounts to the new payments platform.",
  status: "draft",
  in_working_copy: false,
  placement: null,
  replaced_line_id: null,
};
const placements: PlacementTarget[] = [
  {
    entry_id: "x1",
    section: "experience",
    title: "Backend Engineer",
    organization: "Paystream",
    start_date: "2023",
    end_date: "Present",
  },
];
const replaces = { line_id: "l7", text: "Worked on the payments migration." };

function popup(step: MagicWriteStep, start: MagicWriteStart = { entryPoint: "rail" }): string {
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

const sentBody = (fetchFn: ReturnType<typeof vi.fn<typeof fetch>>) =>
  JSON.parse(String(fetchFn.mock.calls[0]?.[1]?.body));

describe("line_id and category go only with a flagged line", () => {
  it("the weak-area card and I don't know send the line and the flag being fixed", () => {
    expect(
      magicWriteBody(
        { entryPoint: "weak_area", lineId: "l7", category: "impact_achievements" },
        answers,
      ),
    ).toMatchObject({ entry_point: "weak_area", line_id: "l7", category: "impact_achievements" });
    expect(
      magicWriteBody(
        { entryPoint: "autofix_unknown", lineId: "l7", category: "brevity_style" },
        answers,
      ),
    ).toMatchObject({ entry_point: "autofix_unknown", line_id: "l7", category: "brevity_style" });
    // A Job-specific line has no category: the line alone.
    const job = magicWriteBody({ entryPoint: "autofix_unknown", lineId: "l7" }, answers);
    expect(job).toMatchObject({ line_id: "l7" });
    expect(job).not.toHaveProperty("category");
  });

  it("the rail, a missing keyword and a weak area with no line left send neither", () => {
    for (const start of [
      { entryPoint: "rail" },
      { entryPoint: "missing_keyword", keyword: "Kafka" },
      { entryPoint: "weak_area" },
    ] as const) {
      const body = magicWriteBody(start, answers);
      expect(body).not.toHaveProperty("line_id");
      expect(body).not.toHaveProperty("category");
    }
  });

  it("the weak-area card starts from the selected line with no numbers, else the first", () => {
    const source = readFileSync(join(ROOT, "components", "results", "ResultsScreen.tsx"), "utf8");
    expect(source).toMatch(
      /weakLines\.find\(\(line\) => line\.line_id === activeLine\) \?\? weakLines\[0\]/,
    );
    expect(source).toContain(
      '{ entryPoint: "weak_area", lineId: weakLine.line_id, category: row.category }',
    );
  });
});

describe("the draft screen", () => {
  const step = (withLine: boolean): MagicWriteStep => ({
    kind: "draft",
    change: draft,
    placements,
    suggestedEntryId: "x1",
    replaces: withLine ? replaces : null,
  });

  it("with replaces: the line above the bullet, Replace this line picked, Add ready", () => {
    const page = popup(step(true), { entryPoint: "weak_area", lineId: "l7" });
    expect(page).toContain(`>${text.draft.replaces}</h3>`);
    expect(page).toContain(`>${replaces.text}</p>`);
    expect(page.indexOf(replaces.text)).toBeLessThan(page.indexOf(draft.draft_text));
    expect(page).toContain(`>${text.draft.where}</legend>`);
    expect(page).toMatch(/type="radio"[^>]*checked="" value="replace"/);
    expect(page).toMatch(/type="radio"[^>]*value="add"/);
    expect(page).not.toMatch(/checked="" value="add"/);
    expect(page).toContain(`>${text.draft.addLine}</span>`);
    // The placement list waits for Add as a new line.
    expect(page).not.toContain('role="combobox"');
    expect(page).not.toMatch(/<button[^>]*disabled=""[^>]*>[^<]*Add to my CV/);
  });

  it("without replaces: as before, the placement list and no replace choice", () => {
    const page = popup(step(false));
    expect(page).not.toContain(text.draft.replaces);
    expect(page).not.toContain('type="radio"');
    expect(page).toContain('role="combobox"');
    expect(page).toContain(`>${text.draft.where}</label>`);
  });

  it("no new colours: the replaced line uses the muted text and card roles", () => {
    const css = readFileSync(join(ROOT, "components", "results", "magic-write.module.css"), "utf8");
    const block = css.slice(
      css.indexOf(".replacedLine {"),
      css.indexOf("}", css.indexOf(".replacedLine {")),
    );
    expect(block).toContain("color: var(--color-on-surface-variant)");
    expect(block).toContain("border: var(--border-width) solid var(--color-border-card)");
  });
});

describe("the approve request for each mode", () => {
  it("replace sends the mode alone; add sends the mode and the entry", async () => {
    const replaced = { ...draft, status: "approved" as const, replaced_line_id: "l7" };
    const fetchFn = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ change: replaced }), { status: 200 }),
    );
    await approveMagicWrite("scan1", "mw1", approveBody({ mode: "replace" }, true), fetchFn);
    expect(sentBody(fetchFn)).toEqual({ decision: "approve", mode: "replace" });
    expect(approveBody({ mode: "add", entryId: "x1" }, true)).toEqual({
      decision: "approve",
      mode: "add",
      entry_id: "x1",
    });
  });

  it("a rail or missing keyword bullet sends what it always has", () => {
    expect(approveBody({ mode: "add", entryId: "x1" }, false)).toEqual({
      decision: "approve",
      entry_id: "x1",
    });
  });
});

describe("after a replacement", () => {
  const approved: MagicWriteChange = {
    ...draft,
    status: "approved",
    in_working_copy: true,
    replaced_line_id: "l7",
  };
  const copy = withBullet([], approved, "impact_achievements");

  it("shows in place of the line and lowers the category's count, as AutoFix does", () => {
    expect(copy).toEqual([
      {
        change_id: "mw1",
        line_id: "l7",
        source: "magic_write",
        text: draft.draft_text,
        placement: null,
        category: "impact_achievements",
        keyword: null,
      },
    ]);
    expect(changedLines(copy).get("l7")).toBe(draft.draft_text);
    expect(fixedByCategory(copy).get("impact_achievements")).toBe(1);
    // A new Magic Write line still counts nowhere and changes no line.
    const added = withBullet([], {
      ...approved,
      replaced_line_id: null,
      placement: { entry_id: "x1", after_line_id: "l7" },
    });
    expect(changedLines(added).size).toBe(0);
    expect(fixedByCategory(added).size).toBe(0);
  });

  it("Changes made shows Before and After, and Undo brings the old line back", () => {
    const lines = new Map([["l7", { lineId: "l7", meta: "Paystream", text: replaces.text }]]);
    const page = html(
      renderToStaticMarkup(
        createElement(ChangesMadePopup, {
          scanSessionId: "scan1",
          changes: copy,
          lines,
          onUndone: () => undefined,
          onClose: () => undefined,
        }),
      ),
    );
    expect(page).toContain("Magic Write · Paystream");
    expect(page).toContain(`>${changesText.before}</span>`);
    expect(page).toContain(`>${replaces.text}</span>`);
    expect(page).toContain(`>${changesText.after}</span>`);
    expect(page).not.toContain(`>${changesText.added}</span>`);
    expect(changedLines(withoutChange(copy, "mw1")).has("l7")).toBe(false);
  });

  it("the CV panel brings the replaced line into view", () => {
    const source = readFileSync(join(ROOT, "components", "results", "AutoFix.tsx"), "utf8");
    expect(source).toContain("revealNext.current = change.replaced_line_id ?? change.change_id");
  });
});

describe("the two new errors", () => {
  it("say what happened in the agreed wording", () => {
    expect(errors.byCode.magic_write_same_as_line).toBe(
      "That is what your line already says. Tell us what changed, such as a result or a number, and we will improve it.",
    );
    expect(errors.byCode.magic_write_no_improvement).toBe(
      "We could not make this line better with what you gave us. Add a result, a number or the scale, and try again.",
    );
    expect(magicWriteOutcome({ kind: "error", code: "magic_write_same_as_line" })).toEqual({
      kind: "sameAsLine",
      message: errors.byCode.magic_write_same_as_line,
    });
    expect(magicWriteOutcome({ kind: "error", code: "magic_write_no_improvement" })).toEqual({
      kind: "noImprovement",
      message: errors.byCode.magic_write_no_improvement,
    });
  });

  it("same as the line: under What did you do?, with the answers kept", () => {
    const source = readFileSync(join(ROOT, "components", "results", "MagicWrite.tsx"), "utf8");
    expect(source).toMatch(
      /outcome\.kind === "sameAsLine"\) \{\s+focusWhat\.current = true;\s+setWhatError\(outcome\.message\);\s+setStep\(\{ kind: "form" \}\);/,
    );
    const form = popup({ kind: "form" });
    expect(form).toContain('id="magic-write-what-error"');
    expect(form).toContain(`value="${answers.what}"`);
  });

  it("no improvement: the failed screen with its line and Edit my answers", () => {
    const page = popup({ kind: "failed", message: errors.byCode.magic_write_no_improvement });
    expect(page).toContain(errors.byCode.magic_write_no_improvement);
    expect(page).not.toContain(text.failed.heading);
    expect(page).toContain(`>${text.failed.editAnswers}</button>`);
    expect(page).not.toContain(`>${text.failed.tryAgain}</button>`);
    // Answers stay in memory; only the screen changes.
    const source = readFileSync(join(ROOT, "components", "results", "MagicWrite.tsx"), "utf8");
    expect(source).toContain('setStep({ kind: "failed", message: outcome.message })');
  });
});
