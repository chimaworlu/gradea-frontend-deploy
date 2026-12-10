import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { HomeDemo } from "../components/marketing/home/HomeDemo";
import { goToHeroUpload } from "../components/marketing/home/HomeTop";
import { HOME_DEMO_BEAT_MS } from "../lib/config";
import { getContent } from "../lib/content";
import {
  DEMO_BEATS,
  demoFrame,
  demoReducer,
  demoSchedule,
  demoView,
  initialDemoState,
  type DemoAction,
  type DemoBeat,
  type DemoKind,
  type DemoState,
} from "../lib/marketing/demo";

// G1 Demo (Build Plan Phase 9, G1 notes "Demo"): the beat order, Replay, tabs, the hero driving
// the demo, Try it and reduced motion.

const text = getContent("marketing/home").demo;

const run = (state: DemoState, ...actions: DemoAction[]) => actions.reduce(demoReducer, state);
const atBeat = (kind: DemoKind, beat: DemoBeat): DemoState =>
  run(initialDemoState(kind), { type: "visible" }, { type: "beat", beat });
const html = (state: DemoState) =>
  renderToStaticMarkup(
    createElement(HomeDemo, { state, dispatch: () => undefined, onTryIt: () => undefined }),
  )
    .replaceAll("&#x27;", "'")
    .replaceAll("&quot;", '"')
    .replaceAll("&amp;", "&");

describe("demo tabs", () => {
  const css = readFileSync("components/marketing/home/HomeDemo.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string) => {
    const at = css.indexOf(`\n${selector} {`);
    return at < 0 ? "" : css.slice(at, css.indexOf("}", at));
  };

  it("draws keyboard focus as a rounded ring inside the tab, never a line at the join", () => {
    // The strip clips its corners, so an outline outside a tab would show at the join only.
    expect(rule(".tabs")).toMatch(/overflow: hidden;/);
    expect(rule(".tab:focus-visible")).toMatch(/outline: none;/);
    const ring = rule(".tab:focus-visible::after");
    expect(ring).toMatch(/inset: var\(--border-width-selected\);/);
    expect(ring).toMatch(/border-radius: var\(--radius-sm\);/);
    expect(ring).toMatch(/solid var\(--color-focus-ring-on-dark\);/);
    // Navy on the selected tab, which is white.
    expect(rule('.tab[aria-selected="true"]:focus-visible::after')).toMatch(
      /border-color: var\(--color-focus-ring\);/,
    );
    expect(css).not.toMatch(/\.tab:(focus|active)[ ,]/);
  });
});

describe("demo order", () => {
  it("plays beats 1 to 6 once, in order, at the configured lengths", () => {
    const schedule = demoSchedule();
    expect(schedule.map((step) => step.beat)).toEqual([...DEMO_BEATS]);
    expect(schedule[0]?.at).toBe(0);
    schedule.slice(1).forEach((step, index) => {
      expect(step.at - (schedule[index]?.at ?? 0)).toBe(HOME_DEMO_BEAT_MS[index]);
    });
  });

  it("General: scan, grade, flag, fix, rewrite, done", () => {
    const beats = DEMO_BEATS.map((beat) => demoFrame("general", beat));
    expect(beats.map((frame) => frame.card)).toEqual([
      "steps",
      "steps",
      "flag",
      "fix",
      "draft",
      "approved",
    ]);
    const [scan, grade, flag, fix, rewrite, done] = beats;
    expect(scan).toMatchObject({ score: 0, tone: "none", barsScored: false, scanning: true });
    expect(scan?.status).toBe(text.general.reading.status);
    expect(grade).toMatchObject({ score: 54, tone: "flagged", stepsDone: 2, stepRunning: 3 });
    expect(grade?.bars.map((bar) => [bar.value, bar.flagged])).toEqual([
      [41, true],
      [72, false],
      [58, false],
      [80, false],
    ]);
    expect(flag?.lines.map((line) => line.state)).toEqual(["selected", "plain", "flagged"]);
    expect(fix?.lines[0]?.state).toBe("pulse");
    expect(fix?.cursor).toBe("fix");
    expect(rewrite?.lines[0]?.state).toBe("struck");
    expect(rewrite?.cursor).toBe("keep");
    expect(done).toMatchObject({ score: 71, status: "Good start", cta: true, cursor: "none" });
    expect(done?.lines[0]).toEqual({ text: text.general.rewrite, state: "approved" });
    expect(done?.bars[0]).toMatchObject({ value: 63, flagged: false });
  });

  it("Job-specific: reads the job first, then matches, fixes and turns the chip green", () => {
    const [read, match, flag, , , done] = DEMO_BEATS.map((beat) => demoFrame("jobSpecific", beat));
    expect(read).toMatchObject({
      page: "job",
      score: 0,
      chipsTitle: text.jobSpecific.requirementsFound,
    });
    expect(read?.chips.every((chip) => chip.state === "found")).toBe(true);
    expect(match).toMatchObject({ page: "cv", score: 48, tone: "flagged" });
    expect(match?.chips.map((chip) => chip.state)).toEqual([
      "matched",
      "matched",
      "missing",
      "missing",
      "missing",
    ]);
    expect(flag?.chips[2]?.state).toBe("missingSelected");
    expect(flag?.lines.map((line) => line.state)).toEqual(["flagged", "selected", "plain"]);
    expect(done).toMatchObject({ score: 63, status: "Getting closer", cta: true });
    expect(done?.chips[2]?.state).toBe("matched");
    expect(done?.lines[1]?.text).toBe(text.jobSpecific.rewrite);
    // Colours carry meaning only: no ring is green at 63, and nothing is red.
    expect(done?.tone).toBe("flagged");
  });
});

describe("playback", () => {
  it("waits on beat 1 until about half visible, then plays; it stays on beat 6", () => {
    const start = initialDemoState("general");
    expect(start).toMatchObject({ beat: 1, status: "waiting" });
    expect(run(start, { type: "visible" }).status).toBe("playing");
    const done = run(atBeat("general", 6), { type: "done" });
    expect(done).toMatchObject({ beat: 6, status: "done" });
    expect(run(done, { type: "visible" })).toBe(done);
  });

  it("Replay restarts the demo that is showing, from beat 1, as a new run", () => {
    const done = run(atBeat("jobSpecific", 6), { type: "done" });
    const replayed = run(done, { type: "replay" });
    expect(replayed).toMatchObject({ kind: "jobSpecific", beat: 1, status: "playing" });
    expect(replayed.run).toBe(done.run + 1);
    expect(replayed.live.score).toBe(0);
  });

  it("a tab change restarts that demo at once; the tab already shown changes nothing", () => {
    const mid = atBeat("general", 4);
    const switched = run(mid, { type: "tab", kind: "jobSpecific" });
    expect(switched).toMatchObject({ kind: "jobSpecific", beat: 1, status: "playing" });
    expect(switched.run).toBe(mid.run + 1);
    expect(run(mid, { type: "tab", kind: "general" })).toBe(mid);
  });

  it("the hero mode drives the demo, which then waits to be half visible", () => {
    const done = run(atBeat("general", 6), { type: "done" });
    const followed = run(done, { type: "heroMode", kind: "jobSpecific" });
    expect(followed).toMatchObject({ kind: "jobSpecific", beat: 1, status: "waiting" });
    expect(run(followed, { type: "heroMode", kind: "jobSpecific" })).toBe(followed);
  });

  it("without GSAP the demo shows its end", () => {
    expect(run(atBeat("general", 2), { type: "finish" })).toMatchObject({
      beat: 6,
      status: "done",
      live: { score: 71 },
    });
  });
});

describe("reduced motion", () => {
  it("shows beat 6 of the selected demo, with no cursor and no Replay; tabs still switch", () => {
    const view = demoView(atBeat("general", 4), true);
    expect(view.frame.beat).toBe(6);
    expect(view).toMatchObject({ cursor: false, replay: false, live: { score: 71 } });
    const switched = demoView(
      run(initialDemoState("general"), { type: "tab", kind: "jobSpecific" }),
      true,
    );
    expect(switched.frame).toMatchObject({ beat: 6, score: 63 });
    expect(demoView(atBeat("general", 4), false)).toMatchObject({ cursor: true, replay: false });
  });
});

describe("the demo card", () => {
  it("has the two tabs, a description for screen readers and a hidden picture", () => {
    const markup = html(initialDemoState("general"));
    expect(markup).toContain(`>${text.title}<`);
    expect(markup).toMatch(new RegExp(`aria-selected="true"[^>]*>${text.tabs.general}<`));
    expect(markup).toMatch(new RegExp(`aria-selected="false"[^>]*>${text.tabs.jobSpecific}<`));
    expect(markup).toContain(text.general.description);
    expect(markup.match(/aria-hidden="true"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(markup).not.toContain(text.tryIt);
  });

  it("beat 6 shows the fix approved, Try it with your CV and Replay", () => {
    const markup = html(run(atBeat("general", 6), { type: "live", live: { score: 71 } }));
    expect(markup).toContain(text.general.approved.label);
    expect(markup).toContain("Score 54 to 71. We only used facts from your CV.");
    expect(markup).toMatch(new RegExp(`<button[^>]*>${text.tryIt}</button>`));
    expect(markup).toContain(`${text.replay}</button>`);
  });

  it("Job-specific beat 1 shows the job, its key requirements and the match score label", () => {
    const markup = html(run(initialDemoState("general"), { type: "tab", kind: "jobSpecific" }));
    expect(markup).toContain(text.job.title);
    expect(markup).toContain(text.jobSpecific.requirementsFound);
    expect(markup).toContain(text.jobSpecific.scoreLabel);
    // Both pages are in the markup so the card keeps one height; only the job is shown.
    const shown = markup.split('data-shown="true"')[1]?.split('data-shown="false"')[0] ?? "";
    const hidden = markup.split('data-shown="false"')[1]?.split('data-shown="true"')[0] ?? "";
    expect(shown).toContain(text.job.title);
    expect(shown).not.toContain(text.cv.name);
    expect(hidden).toContain(text.cv.name);
  });
});

describe("Try it with your CV", () => {
  afterEach(() => vi.unstubAllGlobals());

  function stubPage(reduced: boolean) {
    const target = { scrollIntoView: vi.fn(), focus: vi.fn() };
    vi.stubGlobal("document", { querySelector: vi.fn(() => target) });
    vi.stubGlobal("window", { matchMedia: () => ({ matches: reduced }) });
    return target;
  }

  it("scrolls smoothly up to the hero upload box and focuses it", () => {
    const target = stubPage(false);
    expect(goToHeroUpload()).toBe(true);
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "smooth", block: "center" });
    expect(target.focus).toHaveBeenCalledWith({ preventScroll: true });
  });

  it("jumps instead of scrolling smoothly with reduced motion", () => {
    const target = stubPage(true);
    goToHeroUpload();
    expect(target.scrollIntoView).toHaveBeenCalledWith({ behavior: "auto", block: "center" });
  });
});
