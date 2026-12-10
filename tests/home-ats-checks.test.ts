import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeAts } from "../components/marketing/home/HomeAts";
import { HomeChecks } from "../components/marketing/home/HomeChecks";
import {
  HOME_ATS_COUNT_MS,
  HOME_ATS_STAGE_MS,
  HOME_CHECKS_COUNT_MS,
  HOME_CHECKS_LEAVE_MS,
  HOME_CHECKS_LINE_STAGGER_MS,
} from "../lib/config";
import { getContent } from "../lib/content";
import {
  ATS_INITIAL,
  ATS_READ,
  ATS_TOTAL,
  atsFrame,
  atsReducer,
  atsSchedule,
  atsView,
  type AtsAction,
  type AtsState,
} from "../lib/marketing/ats";
import {
  CHECKS_INITIAL,
  checksReducer,
  checksView,
  revealSteps,
  type ChecksAction,
  type ChecksState,
} from "../lib/marketing/checks";
import { checksSwitchSchedule } from "../lib/marketing/checks-timeline";

// G1 ATS section and What Gradea checks (Build Plan Phase 9, G1 notes "ATS section" and "What
// Gradea checks"): the wording, the four ATS states and their order, the cards, the auto-advance
// and the click, the preview switch order, reduced motion, colour meaning and the phone layouts.

const home = getContent("marketing/home");
const cssOf = (file: string) =>
  readFileSync(file, "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
const ruleIn = (css: string, selector: string) => {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|\\n)\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? "";
};
const mediaBlock = (css: string, query: string) => {
  const start = css.indexOf(`@media ${query} {`);
  if (start < 0) return "";
  let depth = 0;
  for (let index = css.indexOf("{", start); index < css.length; index += 1) {
    if (css[index] === "{") depth += 1;
    if (css[index] === "}") depth -= 1;
    if (depth === 0) return css.slice(start, index + 1);
  }
  return "";
};
const escapeHtml = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/'/g, "&#x27;").replace(/"/g, "&quot;");

describe("ATS wording", () => {
  const ats = home.ats;

  it("says what the notes say", () => {
    expect(ats.title).toBe("See your CV the way an ATS reads it");
    expect(ats.line).toBe("Spot what gets lost before you apply.");
    expect(ats.platformsLabel).toBe("Paste job links from");
    expect(ats.platforms.map((platform) => platform.name)).toEqual([
      "Greenhouse",
      "Lever",
      "BambooHR",
      "Workable",
      "Ashby",
    ]);
    expect(ats.readout.fields.map((field) => [field.label, field.result])).toEqual([
      ["Name", "Detected"],
      ["Contact details", "Detected"],
      ["Experience", "2 roles detected"],
      ["Education", "Detected"],
      ["Skills", "Detected"],
      ["Tables", "Not read"],
    ]);
    expect(ats.readout.chips.map((group) => [group.label, group.items])).toEqual([
      ["Skills found", ["Budgeting", "Scheduling", "Vendor management", "Excel"]],
      ["Lost in the table", ["English", "Yoruba", "Igbo"]],
    ]);
    expect(ats.readout.pill).toEqual({
      waiting: "Waiting to scan",
      scanning: "Scanning",
      issue: "1 issue found",
    });
    expect(ats.cv.tableTag).toBe("Table not read");
  });

  it("the sample CV is made up, with an example.com email", () => {
    expect(ats.cv.contact.filter((item) => item.includes("@"))).toEqual(["ada.eze@example.com"]);
  });

  it("serves the five logo files, not redrawn ones", () => {
    for (const platform of ats.platforms) {
      expect(existsSync(`public/marketing/ats-logos/${platform.key}.svg`)).toBe(true);
    }
  });
});

describe("ATS states", () => {
  const run = (state: AtsState, ...actions: AtsAction[]) => actions.reduce(atsReducer, state);

  it("1 Submitted, 2 Scanning, 3 Settled, 4 Result", () => {
    expect(atsFrame(1)).toMatchObject({ pill: "waiting", subtitle: "submitted", rows: "none" });
    expect(atsFrame(1)).toMatchObject({ scanning: false, tableFlagged: false, result: false });
    expect(atsFrame(2)).toMatchObject({ pill: "scanning", rows: "scanning", scanning: true });
    expect(atsFrame(2).tableFlagged).toBe(false);
    expect(atsFrame(3)).toMatchObject({ rows: "settled", tableFlagged: true, scanning: false });
    expect(atsFrame(3).result).toBe(false);
    expect(atsFrame(4)).toMatchObject({ pill: "issue", subtitle: "read", result: true });
    expect([ATS_READ, ATS_TOTAL]).toEqual([5, 6]);
  });

  it("plays the states in order once half visible, then rests on state 4", () => {
    const { stages, countMs } = atsSchedule();
    expect(stages.map((step) => step.stage)).toEqual([1, 2, 3, 4]);
    const [first = 0, second = 0, third = 0] = HOME_ATS_STAGE_MS;
    expect(stages.map((step) => step.at)).toEqual([
      0,
      first,
      first + second,
      first + second + third,
    ]);
    expect(countMs).toBe(HOME_ATS_COUNT_MS);

    const playing = run(ATS_INITIAL, { type: "visible" });
    expect(playing.status).toBe("playing");
    const counted = run(playing, { type: "stage", stage: 4 }, { type: "count", read: 9 });
    expect(counted.read).toBe(ATS_READ);
    const done = run(counted, { type: "finish" });
    expect(done).toMatchObject({ status: "done", stage: 4, read: ATS_READ });
    expect(run(done, { type: "visible" })).toEqual(done);
  });

  it("Replay restarts from state 1 as a new run", () => {
    const done = run(ATS_INITIAL, { type: "visible" }, { type: "finish" });
    expect(run(done, { type: "replay" })).toEqual({ status: "playing", stage: 1, read: 0, run: 1 });
  });

  it("reduced motion shows state 4, finished, with no Replay", () => {
    expect(atsView(ATS_INITIAL, true)).toEqual({
      frame: atsFrame(4),
      read: ATS_READ,
      replay: false,
    });
    const done = run(ATS_INITIAL, { type: "visible" }, { type: "finish" });
    expect(atsView(done, false).replay).toBe(true);
    expect(atsView(ATS_INITIAL, false).replay).toBe(false);
  });
});

describe("ATS markup", () => {
  const finished = run(ATS_INITIAL, { type: "visible" }, { type: "finish" });
  function run(state: AtsState, ...actions: AtsAction[]) {
    return actions.reduce(atsReducer, state);
  }
  const start = renderToStaticMarkup(createElement(HomeAts));
  const end = renderToStaticMarkup(createElement(HomeAts, { initial: finished }));

  it("waits on state 1: no rows, no chips, no Replay", () => {
    expect(start).toContain('data-stage="1"');
    expect(start).toContain(home.ats.readout.waiting);
    expect(start).toContain("0 of 6");
    expect(start).not.toMatch(/data-row=/);
    expect(start).not.toContain(home.ats.replay);
    expect(start).toContain('data-flagged="false"');
  });

  it("state 4: five read rows, Tables not read, the table flagged, chips in, Replay", () => {
    expect(end.match(/data-row="read"/g)).toHaveLength(5);
    expect(end.match(/data-row="notRead"/g)).toHaveLength(1);
    expect(end).toContain("5 of 6");
    expect(end).toContain('data-pill="issue"');
    expect(end).toContain('data-flagged="true"');
    expect(end).toContain(home.ats.cv.tableTag);
    expect(end.match(/data-tone="strong"/g)).toHaveLength(4);
    expect(end.match(/data-tone="flagged"/g)).toHaveLength(3);
    expect(end).toMatch(/<button[^>]*>.*Replay<\/button>/);
  });

  it("the panel is a picture; screen readers get one sentence, the logos their names", () => {
    expect(end.match(/aria-hidden="true"/g)?.length).toBeGreaterThan(0);
    expect(end).toContain(escapeHtml(home.ats.description));
    for (const platform of home.ats.platforms) expect(end).toContain(`alt="${platform.name}"`);
  });

  it("the Languages table is a real borderless table with a header row", () => {
    expect(end).toMatch(/<table[^>]*><thead><tr><th>Language<\/th><th>Level<\/th><\/tr><\/thead>/);
    const css = cssOf("components/marketing/home/HomeAts.module.css");
    expect(ruleIn(css, ".table th,\n.table td")).toMatch(
      /border-bottom: var\(--border-width\) solid/,
    );
    expect(css).not.toMatch(
      /border-(left|right): var\(--border-width\) solid var\(--color-border-card\);\s*}\s*\.table/,
    );
  });
});

describe("ATS styles", () => {
  const css = cssOf("components/marketing/home/HomeAts.module.css");

  it("green only for read and passed, amber only for flagged, no red", () => {
    expect(ruleIn(css, '.row[data-row="read"]')).toMatch(/--color-on-dark-green/);
    expect(ruleIn(css, '.row[data-row="notRead"]')).toMatch(/--color-on-dark-amber/);
    expect(ruleIn(css, '.chip[data-tone="strong"]')).toMatch(/--color-on-dark-green/);
    expect(ruleIn(css, '.chip[data-tone="flagged"]')).toMatch(/--color-on-dark-amber/);
    expect(ruleIn(css, '.pill[data-pill="issue"]')).toMatch(/--color-on-dark-amber/);
    expect(ruleIn(css, '.tableBox[data-flagged="true"]')).toMatch(
      /border-color: var\(--color-warning\);/,
    );
    expect(ruleIn(css, ".fill")).toMatch(/background: var\(--color-on-dark-green\);/);
    expect(css).not.toMatch(/--color-error|danger/);
  });

  it("the scan line is the navy tint; motion is fade and slide only", () => {
    expect(ruleIn(css, ".scan")).toMatch(/background: var\(--color-on-dark-blue\);/);
    expect(css).not.toMatch(/bounce|elastic|scale\(/);
  });

  it("stacks on phones and tablets, side by side from desktop", () => {
    expect(ruleIn(css, ".body")).toMatch(/grid-template-columns: minmax\(0, 1fr\);/);
    expect(ruleIn(mediaBlock(css, "(width >= 1024px)"), ".body")).toMatch(
      /grid-template-columns: repeat\(2, minmax\(0, 1fr\)\);/,
    );
  });

  it("uses tokens only: no px, no colour values", () => {
    expect(css.replace(/@media \(width [<>]=? \d+px\)/g, "")).not.toMatch(/\d+px/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });
});

describe("What Gradea checks wording", () => {
  const checks = home.checks;

  it("says what the notes say, with the demo card's scores", () => {
    expect(checks.title).toBe("What Gradea checks");
    expect(checks.line).toBe("Four scores, one overall grade out of 100.");
    expect(checks.note).toBe("Every flagged line comes with a fix you can approve.");
    expect(
      checks.categories.map((category) => [category.name, category.line, category.score]),
    ).toEqual([
      ["Impact & Achievements", "Results, not just duties.", 41],
      ["Brevity & Style", "Clear, tight and easy to skim.", 72],
      ["Leadership & Growth Signals", "Ownership and progress.", 58],
      ["ATS & Formatting", "Software can read it all.", 80],
    ]);
    // Scores and the flagged category match the demo card (G1 notes).
    expect(
      checks.categories.map((category) => [
        category.name,
        category.score,
        category.tone === "flagged",
      ]),
    ).toEqual(home.demo.general.bars.map((bar) => [bar.name, bar.before, bar.flagged]));
  });

  it("each preview has two strong lines and one flagged line with a tag", () => {
    for (const category of checks.categories) {
      expect(category.lines).toHaveLength(3);
      expect(category.lines.filter((line) => line.tag !== "")).toHaveLength(1);
    }
    expect(
      checks.categories.map((category) => category.lines.find((line) => line.tag)?.tag),
    ).toEqual(["No result", "Too long", "No ownership", "Table"]);
  });
});

describe("What Gradea checks behaviour", () => {
  const run = (state: ChecksState, ...actions: ChecksAction[]) =>
    actions.reduce(checksReducer, state);

  it("the first card is open on load and drawn in full", () => {
    expect(CHECKS_INITIAL).toMatchObject({ running: false, open: 0, shown: 0, phase: "settled" });
    expect(CHECKS_INITIAL.count).toBe(41);
    expect(CHECKS_INITIAL.step).toBe(revealSteps(0));
  });

  it("starting plays the first preview in, with nothing to fade out", () => {
    const started = run(CHECKS_INITIAL, { type: "start" });
    expect(started).toMatchObject({ running: true, open: 0, reveal: 1, leave: false, bar: 1 });
    expect(run(started, { type: "start" })).toEqual(started);
  });

  it("when the bar ends the next card opens by itself, and it loops", () => {
    let state = run(CHECKS_INITIAL, { type: "start" });
    const opened: number[] = [];
    for (let turn = 0; turn < 5; turn += 1) {
      state = run(state, { type: "show" }, { type: "settle" }, { type: "advance" });
      opened.push(state.open);
    }
    expect(opened).toEqual([1, 2, 3, 0, 1]);
    expect(state.leave).toBe(true);
    // Nothing advances before the section has started.
    expect(run(CHECKS_INITIAL, { type: "advance" }).open).toBe(0);
  });

  it("a click opens a card at once and restarts the bar from there", () => {
    const started = run(CHECKS_INITIAL, { type: "start" }, { type: "show" }, { type: "settle" });
    const clicked = run(started, { type: "open", index: 2, reduced: false });
    expect(clicked).toMatchObject({
      open: 2,
      leave: true,
      reveal: started.reveal + 1,
      bar: started.bar + 1,
    });
    // Then the next to open by itself is the one after the clicked card.
    expect(run(clicked, { type: "show" }, { type: "settle" }, { type: "advance" }).open).toBe(3);
    // The open card again: only its bar restarts.
    const again = run(clicked, { type: "open", index: 2, reduced: false });
    expect(again).toMatchObject({ open: 2, reveal: clicked.reveal, bar: clicked.bar + 1 });
  });

  it("reduced motion: click only, the card opens in full at once with no switch to play", () => {
    const clicked = run(CHECKS_INITIAL, { type: "open", index: 1, reduced: true });
    expect(clicked).toMatchObject({
      running: false,
      open: 1,
      shown: 1,
      phase: "settled",
      count: 72,
    });
    expect(clicked.reveal).toBe(0);
    expect(run(clicked, { type: "advance" }).open).toBe(1);
    const mid = run(CHECKS_INITIAL, { type: "start" }, { type: "show" });
    expect(checksView(mid, true)).toEqual({
      shown: 0,
      phase: "settled",
      count: 41,
      step: revealSteps(0),
    });
  });

  it("a switch: fade out, count up, lines 150ms apart, flag and tag, then the note", () => {
    const { showAt, countMs, steps, settleAt } = checksSwitchSchedule(1, true);
    expect(showAt).toBe(HOME_CHECKS_LEAVE_MS);
    expect(countMs).toBe(HOME_CHECKS_COUNT_MS);
    expect(steps.map((step) => step.step)).toEqual([1, 2, 3, 4, 5]);
    expect(steps[0]?.at).toBe(showAt + countMs);
    expect((steps[1]?.at ?? 0) - (steps[0]?.at ?? 0)).toBe(HOME_CHECKS_LINE_STAGGER_MS);
    expect(settleAt).toBeGreaterThan(steps.at(-1)?.at ?? 0);
    expect(checksSwitchSchedule(0, false).showAt).toBe(0);
  });
});

describe("What Gradea checks markup", () => {
  const html = renderToStaticMarkup(createElement(HomeChecks));

  it("four text-only cards, the first open with its line and a waiting bar", () => {
    expect(html.match(/aria-expanded="true"/g)).toHaveLength(1);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(3);
    expect(html).toContain(escapeHtml(home.checks.categories[0]?.line ?? ""));
    expect(html).toMatch(/data-running="false"/);
  });

  it("the preview is drawn in full on load, once inside the card and once on the right", () => {
    expect(html.match(/data-phase="settled"/g)).toHaveLength(2);
    expect(html.match(/data-shown="true"/g)).toHaveLength(8);
    expect(html.match(/data-flag="true"/g)).toHaveLength(2);
    expect(html).toContain(">41</span>");
  });

  it("mid-switch: the first line in, the flag and note still to come", () => {
    const actions: ChecksAction[] = [
      { type: "start" },
      { type: "show" },
      { type: "step", value: 1 },
    ];
    const state = actions.reduce(checksReducer, CHECKS_INITIAL);
    const mid = renderToStaticMarkup(createElement(HomeChecks, { initial: state }));
    expect(mid.match(/data-shown="true"/g)).toHaveLength(2);
    expect(mid).not.toMatch(/data-flag="true"/);
  });
});

describe("What Gradea checks styles", () => {
  const css = cssOf("components/marketing/home/HomeChecks.module.css");

  it("phones: the preview inside the open card; desktop: its own panel", () => {
    expect(ruleIn(css, ".desktopPreview")).toMatch(/display: none;/);
    const desktop = mediaBlock(css, "(width >= 1024px)");
    expect(ruleIn(desktop, ".desktopPreview")).toMatch(/display: block;/);
    expect(ruleIn(desktop, ".phonePreview")).toMatch(/display: none;/);
  });

  it("the open card has the warm tint and a dark accent bar; strong green, flagged amber", () => {
    expect(ruleIn(css, '.card[data-open="true"]')).toMatch(/background: var\(--color-surface\);/);
    expect(ruleIn(css, '.card[data-open="true"]::before')).toMatch(
      /background: var\(--color-on-surface\);/,
    );
    expect(ruleIn(css, '.line[data-kind="strong"]')).toMatch(/--color-success-container/);
    expect(ruleIn(css, '.line[data-flag="true"]')).toMatch(/--color-tertiary-container/);
    expect(ruleIn(css, '.previewScore[data-tone="flagged"] .scoreNumber')).toMatch(
      /--color-warning/,
    );
    expect(css).not.toMatch(/--color-error/);
  });

  it("only hides the preview to play it when motion is allowed; keyboard focus pauses the bar", () => {
    const motion = mediaBlock(css, "(prefers-reduced-motion: no-preference)");
    expect(motion).toMatch(/\.preview\[data-reveal="waiting"\]/);
    expect(ruleIn(css, ".list:has(:focus-visible) .barFill")).toMatch(
      /animation-play-state: paused;/,
    );
  });

  it("uses tokens only: no px, no colour values", () => {
    expect(css.replace(/@media \(width [<>]=? \d+px\)/g, "")).not.toMatch(/\d+px/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });
});
