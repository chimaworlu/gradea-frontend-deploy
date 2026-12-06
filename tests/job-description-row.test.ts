import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, isValidElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { JobDescriptionRow, JobDescriptionRowView } from "../components/results/JobDescriptionRow";
import { JobResults } from "../components/results/JobResults";
import { getContent } from "../lib/content";
import type { ScoredJobResult } from "../lib/scan/result";

// C1 PRO, Job description open: the "Job description" row under the lines to tailor.

const text = getContent("shared/job-description");
const ROOT = join(__dirname, "..");
const saved =
  "Product Designer, Example Company\n\nWe are looking for a Product Designer.\nWhat you will do";

const row = (value: string | null | undefined) =>
  renderToStaticMarkup(createElement(JobDescriptionRow, { text: value }));

const view = (open: boolean, onToggle = () => undefined) =>
  createElement(JobDescriptionRowView, { text: saved, open, panelId: "jd", onToggle });

const drawn = (onToggle: () => void) =>
  JobDescriptionRowView({ text: saved, open: false, panelId: "jd", onToggle });

/**
 * The first page element of a type in the view's tree, read without a browser. The view is
 * called as a function (it has no hooks); icons inside it are not opened.
 */
function find(node: unknown, type: string): ReactElement<Record<string, unknown>> | undefined {
  if (!isValidElement<Record<string, unknown>>(node)) return undefined;
  if (node.type === type) return node;
  const children: unknown = node.props.children;
  const list: unknown[] = Array.isArray(children) ? children : [children];
  for (const child of list) {
    const found = find(child, type);
    if (found !== undefined) return found;
  }
  return undefined;
}

describe("the Job description row", () => {
  it("is not drawn with no text, empty text or blank text", () => {
    expect(row(null)).toBe("");
    expect(row(undefined)).toBe("");
    expect(row("")).toBe("");
    expect(row("  \n ")).toBe("");
  });

  it("is closed at first: a real button, the chevron down, the text hidden", () => {
    const page = row(saved);
    expect(page).toMatch(/<button type="button"[^>]*aria-expanded="false" aria-controls="[^"]+"/);
    expect(page).toContain(`>${text.label}</span>`);
    expect(page).toContain("m6 9 6 6 6-6"); // chevronDown
    const controls = page.match(/aria-controls="([^"]+)"/)?.[1];
    expect(page).toContain(`id="${controls}" hidden=""`);
  });

  it("opens and closes with a click; Enter and Space do the same on a real button", () => {
    const onToggle = vi.fn();
    const button = find(drawn(onToggle), "button");
    expect(button?.props.type).toBe("button");
    // No key handler of its own: the browser turns Enter and Space on a button into a click.
    expect(button?.props.onKeyDown).toBeUndefined();
    const click = button?.props.onClick;
    if (typeof click === "function") click();
    expect(onToggle).toHaveBeenCalledTimes(1);

    const open = renderToStaticMarkup(view(true));
    expect(open).toContain('aria-expanded="true"');
    expect(open).toContain("m18 15-6-6-6 6"); // chevronUp
    expect(open).not.toContain('hidden=""');
  });

  it("shows the saved text as plain text, line breaks kept, with its name and note", () => {
    const open = renderToStaticMarkup(view(true));
    expect(open).toContain(
      `role="region" aria-label="${text.textLabel}" tabindex="0">${saved}</div>`,
    );
    expect(open).toContain(`>${text.saved}</p>`);
    // Plain text: markup in a job description is shown as text, never run as HTML.
    const tagged = renderToStaticMarkup(
      createElement(JobDescriptionRowView, {
        text: "<b>Bold</b>",
        open: true,
        panelId: "jd",
        onToggle: () => undefined,
      }),
    );
    expect(tagged).toContain("&lt;b&gt;Bold&lt;/b&gt;");
    const css = readFileSync(
      join(ROOT, "components", "results", "job-description-row.module.css"),
      "utf8",
    );
    expect(css).toMatch(/white-space: pre-wrap;/);
    expect(css).toMatch(/max-height: calc\(var\(--space-96\) \* 2\.5\);/);
    expect(css).toMatch(/overflow-y: auto;/);
  });
});

describe("where it shows", () => {
  const result = (job_description: string | null, missing_locked: boolean): ScoredJobResult => ({
    scan_type: "smart_target",
    scan_session_id: "scan1",
    status: "done",
    failure: null,
    career_level_used: "mid",
    relevancy_score: 72,
    summary: null,
    keyword_groups: [],
    missing_locked,
    job_description,
    tailor_groups: [],
    cv: [],
    working_copy: [],
    autofix_trial_used: false,
    retry_after: null,
  });
  const context = (plan: AutoFixContext["plan"]): AutoFixContext => ({
    plan,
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
  });
  const page = (job: ScoredJobResult, plan: AutoFixContext["plan"]) =>
    renderToStaticMarkup(createElement(JobResults, { result: job, autofix: context(plan) }));

  it("PRO Job-specific results: the row under the lines to tailor", () => {
    expect(page(result(saved, false), "pro")).toContain(`>${text.label}</span>`);
    expect(page(result(null, false), "pro")).not.toContain(`>${text.label}</span>`);
  });

  it("not on Free, even if a text came, and not on General results", () => {
    expect(page(result(saved, true), "free")).not.toContain(`>${text.label}</span>`);
    const general = readFileSync(join(ROOT, "components", "results", "ResultsScreen.tsx"), "utf8");
    const generalPage = general.slice(0, general.indexOf("export function ReadyJobResults"));
    expect(generalPage).not.toContain("JobDescriptionRow");
  });
});
