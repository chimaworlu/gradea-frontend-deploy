import { existsSync, readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "../app/(marketing)/general-analysis/page";
import sitemap from "../app/sitemap";
import { GeneralAnalysisPage } from "../components/marketing/general/GeneralAnalysisPage";
import { GENERAL_LEVEL_MS } from "../lib/config";
import { getContent } from "../lib/content";
import {
  FIXED_MS,
  FREE_MS,
  FREE_TIMES,
  HERO_MS,
  LEVEL_INITIAL,
  REPORT_MS,
  fixedFrame,
  freeFrame,
  heroFrame,
  levelReducer,
  levelScores,
  reportFrame,
} from "../lib/marketing/general";
import { FREE_LOCKED, FREE_OPEN } from "../lib/marketing/free-demo";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import { FINISHED, counted, progress } from "../lib/marketing/sequence";

// G2 General Analysis page (Build Plan Phase 9): the order of each sequence, the finished state,
// the temporary links, the exact answers and the page's search data.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const text = getContent("marketing/general-analysis");
const markup = renderToStaticMarkup(createElement(GeneralAnalysisPage))
  .replaceAll("&#x27;", "'")
  .replaceAll("&amp;", "&");
const SCORES = [41, 72, 58, 80];

/** Every moment of a sequence, 10ms apart, for "never" and "in this order" checks. */
const moments = (total: number) =>
  Array.from({ length: Math.ceil(total / 10) + 1 }, (_, i) => i * 10);

describe("G2 sequences", () => {
  it("counts and grows without overshooting (no bounce)", () => {
    const steps = moments(1000).map((ms) => counted(63, ms, 100));
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
    expect(steps[0]).toBe(0);
    expect(Math.max(...steps)).toBe(63);
    expect(progress(FINISHED, 100, 800)).toBe(1);
  });

  it("hero: the ring fills to 63, then the status, then the bars one after another", () => {
    expect(heroFrame(0)).toMatchObject({
      track: 0,
      score: 0,
      statusShown: false,
      bars: [0, 0, 0, 0],
    });
    for (const ms of moments(HERO_MS)) {
      const frame = heroFrame(ms);
      if (frame.statusShown) expect(frame.score).toBe(63);
      if (frame.bars.some((bar) => bar > 0)) expect(frame.statusShown).toBe(true);
    }
    const started = (index: number) =>
      moments(HERO_MS).find((ms) => (heroFrame(ms).bars[index] ?? 0) > 0);
    const starts = SCORES.map((_, index) => started(index) ?? 0);
    expect(starts).toEqual([...starts].sort((a, b) => a - b));
    expect(new Set(starts).size).toBe(4);
    for (const ms of [HERO_MS, FINISHED]) {
      expect(heroFrame(ms)).toEqual({ track: 1, score: 63, statusShown: true, bars: SCORES });
    }
  });

  it("report: grade, scores and lines light up in turn, then all are lit and finished", () => {
    const order = moments(REPORT_MS).map((ms) => reportFrame(ms).lit);
    expect([...new Set(order)]).toEqual(["grade", "scores", "lines", undefined]);
    for (const ms of moments(REPORT_MS)) {
      const frame = reportFrame(ms);
      if (frame.lit !== "grade") expect(frame.score).toBe(63);
      if (frame.lit === "lines") expect(frame.bars).toEqual(SCORES);
      // A line starts only after the one before it has its reason.
      frame.lines.slice(1).forEach((line, index) => {
        if (line.typedMs >= 0) expect(frame.lines[index]?.reasonShown).toBe(true);
      });
    }
    const end = reportFrame(FINISHED);
    expect(end).toMatchObject({ lit: undefined, score: 63, bars: SCORES });
    expect(end.lines.every((line) => line.reasonShown && line.typedMs === FINISHED)).toBe(true);
  });

  it("fixed: rows start 500ms apart; name, Before, arrow, After, typing, note", () => {
    const first = (pick: (row: ReturnType<typeof fixedFrame>[number]) => boolean, row: number) =>
      moments(FIXED_MS).find((ms) => {
        const found = fixedFrame(ms)[row];
        return found !== undefined && pick(found);
      }) ?? -1;
    expect([0, 1, 2].map((row) => first((frame) => frame.nameShown, row))).toEqual([0, 500, 1000]);
    const times = [
      first((row) => row.nameShown, 0),
      first((row) => row.beforeShown, 0),
      first((row) => row.arrowShown, 0),
      first((row) => row.afterShown, 0),
      first((row) => row.typedMs >= 0, 0),
      first((row) => row.noteShown, 0),
    ];
    expect(times).toEqual([...times].sort((a, b) => a - b));
    expect(new Set(times).size).toBe(6);
    // Every note comes once its own line has been typed.
    expect(fixedFrame(FIXED_MS).every((row) => row.noteShown)).toBe(true);
  });

  it("free: scores, lines, AutoFix once, a click on a locked category, then back to the open one", () => {
    const frames = moments(FREE_MS).map((ms) => freeFrame(ms));
    const runs = <T>(values: T[]) => values.filter((value, index) => value !== values[index - 1]);
    expect(runs(frames.map((frame) => frame.open))).toEqual([FREE_OPEN, FREE_LOCKED, FREE_OPEN]);
    expect(runs(frames.map((frame) => frame.highlight))).toEqual([false, true, false]);
    expect(runs(frames.map((frame) => frame.pointer.shown))).toEqual([false, true, false]);
    const typedBy = freeFrame(FREE_TIMES.highlightAt);
    expect(typedBy.scores).toEqual(SCORES);
    expect(typedBy.lines.every((line) => line.reasonShown)).toBe(true);
    // The pointer is on the row before it clicks it.
    expect(freeFrame(FREE_TIMES.lockedClick).pointer).toMatchObject({ row: 1, pressed: true });
    expect(freeFrame(FREE_TIMES.openClick).pointer).toMatchObject({ row: 0, pressed: true });
    expect(freeFrame(FINISHED)).toMatchObject({
      open: FREE_OPEN,
      highlight: false,
      scores: SCORES,
      pointer: { shown: false, pressed: false },
    });
  });
});

describe("G2 level switch", () => {
  const pick = (index: number) => ({ type: "pick", index, instant: true }) as const;

  it("has the illustrative scores for each level, and only Impact and Leadership change", () => {
    const expected = [
      [62, 58],
      [52, 49],
      [44, 40],
      [38, 34],
    ];
    expected.forEach(([impact, leadership], index) => {
      const scores = levelScores(levelReducer(LEVEL_INITIAL, pick(index)));
      expect(scores).toEqual({ impact, leadership, brevity: 72, ats: 80 });
      expect(Math.min(...Object.values(scores))).toBe(leadership);
    });
  });

  it("moves on every 4 seconds and goes from Executive back to Entry-Level", () => {
    expect(GENERAL_LEVEL_MS).toBe(4000);
    let state = LEVEL_INITIAL;
    const seen = [0, 1, 2, 3, 4].map(() => {
      state = levelReducer(state, { type: "next" });
      return state.index;
    });
    expect(seen).toEqual([1, 2, 3, 0, 1]);
  });

  it("counts from the values showing, so a pick halfway never jumps", () => {
    const moving = levelReducer(levelReducer(LEVEL_INITIAL, { type: "next" }), {
      type: "count",
      share: 0.5,
    });
    expect(levelScores(moving).impact).toBe(57);
    const picked = levelReducer(moving, { type: "pick", index: 3, instant: false });
    expect(levelScores(picked).impact).toBe(57);
    // The same level again still restarts the timer.
    expect(levelReducer(picked, pick(3)).run).toBe(picked.run + 1);
  });
});

describe("G2 page", () => {
  /** Where the links with this text go. */
  const hrefs = (label: string) =>
    [...markup.matchAll(/<a[^>]*href="([^"]*)"[^>]*>((?:(?!<\/a>).)*)<\/a>/g)]
      .filter((match) => (match[2] ?? "").replace(/<[^>]*>/g, "").trim() === label)
      .map((match) => match[1]);

  it("has one H1 and every section in order", () => {
    expect(markup.match(/<h1/g)).toHaveLength(1);
    const titles = [
      text.hero.title,
      text.report.title,
      text.fixed.title,
      text.level.title,
      text.free.title,
      text.questions.title,
      text.smartTarget.title,
      text.finalCta.title,
    ];
    const places = titles.map((title) =>
      markup.search(new RegExp(`<h[12][^>]*>${title.replace(/[.?]/g, "\\$&")}<`)),
    );
    expect(places.every((place) => place > 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("is complete in the HTML, before any script: finished scores and every line", () => {
    for (const example of text.fixed.examples) {
      for (const line of [example.before, example.reason, example.after, example.note]) {
        expect(markup).toContain(line);
      }
    }
    expect(markup).toContain('stroke-dashoffset="37"');
    expect(markup).not.toMatch(/data-shown="false"[^>]*>(?:No result|From facts)/);
  });

  it("sends the upload box and the final button to Contact, Get PRO to Pricing, the band to Smart Target", () => {
    expect(hrefs("Choose a file")).toEqual(["/contact"]);
    expect(hrefs(text.finalCta.button)).toEqual(["/contact"]);
    expect(hrefs(text.free.getPro)).toEqual(["/pricing"]);
    expect(hrefs(text.smartTarget.button)).toEqual(["/smart-target"]);
    expect(hrefs(text.questions.contact)).toEqual(["/contact"]);
    // This page has the General box only.
    expect(markup).not.toContain("Paste the job description");
  });

  it("uses the exact answers, all closed, with the same ones in the FAQ data", () => {
    expect(text.questions.items.map((item) => item.answer)).toEqual([
      "Four things: Impact & Achievements, Brevity & Style, Leadership & Growth Signals, and ATS & Formatting. Each gets a score out of 100, plus an overall grade.",
      "No. General Analysis scores your CV on its own. To match it to a role, use Smart Target.",
      "Five a month. PRO has no limit.",
      "PDF or DOCX.",
      "Yes. Impact and Leadership are scored for your level: Entry-Level, Mid-Level, Senior or Executive.",
      "We don't keep your original file.",
    ]);
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(6);
    expect(markup).not.toContain('aria-expanded="true"');
    const raw = renderToStaticMarkup(createElement(GeneralAnalysisPage));
    const data: unknown = JSON.parse(
      /<script type="application\/ld\+json">(.*?)<\/script>/.exec(raw)?.[1] ?? "null",
    );
    expect(data).toMatchObject({
      "@type": "FAQPage",
      mainEntity: text.questions.items.map((item) => ({
        name: item.question,
        acceptedAnswer: { text: item.answer },
      })),
    });
  });

  it("marks the three locked categories for everyone, not by colour alone", () => {
    expect(markup.match(new RegExp(`>${text.free.locked}<`, "g"))).toHaveLength(3);
    expect(markup).toMatch(/aria-pressed="true"[^>]*data-lowest="true"/);
  });

  it("has its title with resume, its description, address and share image, and is in the sitemap", () => {
    expect(metadata.title).toMatch(/CV or resume/);
    expect(metadata.description).toBe(text.meta.description);
    expect(metadata.alternates).toEqual({ canonical: "/general-analysis" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(metadata.robots).toBeUndefined();
    expect(existsSync(`public${SHARE_IMAGE.url}`)).toBe(true);
    const image = readFileSync(`public${SHARE_IMAGE.url}`);
    expect([image.readUInt32BE(16), image.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/general-analysis");
  });
});

describe("G2 styles", () => {
  const folder = "components/marketing/general";
  const sheets = readdirSync(folder)
    .filter((file) => file.endsWith(".css"))
    .map((file) => readFileSync(`${folder}/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, ""));

  it("uses tokens only: no px, no raw colours, nothing that scrolls", () => {
    for (const css of sheets) {
      expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b|rgba?\(/i);
      expect(css).not.toMatch(/overflow(-[xy])?: (auto|scroll)/);
    }
  });

  it("hides what waits to play only when motion is allowed", () => {
    for (const css of sheets) {
      const outside = css
        .replace(/\r\n/g, "\n")
        .replace(/\n@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g, "");
      expect(outside).not.toMatch(/data-reveal="waiting"/);
    }
  });
});
