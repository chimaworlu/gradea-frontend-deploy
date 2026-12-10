import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "../app/(marketing)/how-it-works/page";
import sitemap from "../app/sitemap";
import { HowItWorksPage } from "../components/marketing/how/HowItWorksPage";
import { getContent } from "../lib/content";
import { ATS_READ } from "../lib/marketing/ats";
import {
  ATS_VIEW_MS,
  AUTOFIX_MS,
  HISTORY_MS,
  LINES_MS,
  MAGIC_WRITE_MS,
  MATCH_MS,
  SCORES_MS,
  UPLOAD_MS,
  atsViewFrame,
  autofixFrame,
  flaggedFrame,
  goToSection,
  historyFrame,
  magicWriteFrame,
  matchFrame,
  readingSection,
  scoresFrame,
  uploadFrame,
} from "../lib/marketing/how-it-works";
import { navCurrent } from "../lib/marketing/links";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import { FINISHED } from "../lib/marketing/sequence";
import { SCRIPT_FALLBACK } from "../lib/marketing/script-fallback";
import { panelStage } from "../lib/marketing/use-panel-sequence";

// G11 How it works page (Build Plan Phase 9, G11 notes): the pills and their sections, the plan tags
// against the Pricing table, the locked line, each panel's order, the exact answers and the links.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const text = getContent("marketing/how-it-works");
const general = getContent("marketing/general-analysis");
const smart = getContent("marketing/smart-target");
const home = getContent("marketing/home");
const page = renderToStaticMarkup(createElement(HowItWorksPage))
  .replaceAll("&#x27;", "'")
  .replaceAll("&quot;", '"')
  .replaceAll("&amp;", "&");
const sections = [
  text.upload,
  text.scores,
  text.ats,
  text.lines,
  text.match,
  text.autofix,
  text.magicWrite,
  text.history,
  text.download,
  text.yourData,
];

/** Every 20ms of a sequence, so the order is checked without knowing its times. */
const play = <Frame>(frameAt: (ms: number) => Frame, total: number) =>
  Array.from({ length: Math.ceil(total / 20) + 1 }, (_, step) => frameAt(step * 20));

describe("G11 pills", () => {
  it("has ten, in order, each with one section to go to", () => {
    expect(text.hero.pills.map((pill) => `${pill.number} ${pill.label}`)).toEqual([
      "01 Upload",
      "02 Scores",
      "03 ATS view",
      "04 Flagged lines",
      "05 Smart Target",
      "06 AutoFix",
      "07 Magic Write",
      "08 Re-score and history",
      "09 Download",
      "10 Your data",
    ]);
    const places = text.hero.pills.map((pill) => {
      expect(page.split(` id="${pill.id}"`)).toHaveLength(2);
      expect(page).toContain(`href="#${pill.id}"`);
      return page.indexOf(` id="${pill.id}"`);
    });
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  it("each section has its pill's number and id", () => {
    expect(sections.map(({ id, number }) => ({ id, number }))).toEqual(
      text.hero.pills.map(({ id, number }) => ({ id, number })),
    );
  });

  it("the panels swap sides from section to section, the text always first in the page", () => {
    const sides = [...page.matchAll(/data-panel="(\w+)"/g)].map((match) => match[1]);
    expect(sides).toEqual(sections.map((_, index) => (index % 2 === 0 ? "right" : "left")));
  });

  it("a pick leaves no #section in the address, so a reload starts at the top", () => {
    const pick = (hash: string, reduced: boolean, id = "your-data") => {
      const addresses: unknown[] = [];
      const moves: unknown[] = [];
      const section = {
        focus: (options?: FocusOptions) => moves.push(options),
        scrollIntoView: (options?: boolean | ScrollIntoViewOptions) => moves.push(options),
      };
      const found = goToSection(
        {
          document: { getElementById: (wanted) => (wanted === "your-data" ? section : null) },
          location: { hash, pathname: "/how-it-works", search: "?a=1" },
          history: {
            state: { router: 1 },
            replaceState: (state, _, url) => addresses.push([state, url]),
          },
        },
        id,
        reduced,
      );
      return { found, addresses, moves };
    };
    expect(pick("", false)).toEqual({
      found: true,
      addresses: [],
      moves: [{ preventScroll: true }, { behavior: "smooth" }],
    });
    // Arrived on a link to a section, then picked another; the router's own state is kept.
    expect(pick("#autofix", true)).toEqual({
      found: true,
      addresses: [[{ router: 1 }, "/how-it-works?a=1"]],
      moves: [{ preventScroll: true }, { behavior: "instant" }],
    });
    expect(pick("#autofix", false, "gone")).toEqual({ found: false, addresses: [], moves: [] });
  });

  it("01 is the one active pill in the page as it loads", () => {
    const active = [...page.matchAll(/<a href="#([^"]*)"[^>]*aria-current="location"/g)];
    // The hero's row and the hidden slim bar.
    expect(active.map((match) => match[1])).toEqual(["upload", "upload"]);
  });

  it("marks the last section past the reading line, and 01 from the top of the page", () => {
    expect(readingSection([400, 900, 1500], 360)).toBe(0);
    expect(readingSection([360, 900, 1500], 360)).toBe(0);
    expect(readingSection([-700, 100, 600], 360)).toBe(1);
    expect(readingSection([-2000, -1200, -600], 360)).toBe(2);
  });
});

describe("G11 plan tags", () => {
  const { rows, free, pro } = getContent("marketing/pricing").compare;

  it("are the notes' tags, in the Pricing table's words", () => {
    expect(sections.map((section) => section.tags)).toEqual([
      [free],
      [free],
      [free],
      [free, pro],
      [free, pro],
      [free, pro],
      [pro],
      [free, pro],
      [free, pro],
      [],
    ]);
  });

  it("match the Pricing table: Free only where Free has it, PRO wherever the plans differ", () => {
    const features: [string, readonly string[]][] = [
      ["Scores and issue counts", text.scores.tags],
      ["Feedback on flagged lines", text.lines.tags],
      ["Smart Target scans", text.match.tags],
      ["Missing keywords (Smart Target)", text.match.tags],
      ["AutoFix", text.autofix.tags],
      ["Magic Write", text.magicWrite.tags],
      ["History", text.history.tags],
      ["Download in PDF or DOCX", text.download.tags],
    ];
    for (const [feature, tags] of features) {
      const row = rows.find((item) => item.feature === feature);
      if (row === undefined) throw new Error(`Pricing has no row "${feature}".`);
      expect([feature, tags.includes(free)]).toEqual([feature, row.free.kind !== "none"]);
      const same = row.free.kind === row.pro.kind && row.free.text === row.pro.text;
      if (!same) expect([feature, tags.includes(pro)]).toEqual([feature, true]);
    }
  });
});

describe("G11 panels agree with the pages they come from", () => {
  it("shows the same score, match, fields and chips", () => {
    for (const { name, score } of general.sample.categories) {
      expect(page).toContain(name);
      expect(page).toContain(`>${score}<`);
    }
    expect(page).toContain(smart.match.job);
    for (const field of home.ats.readout.fields) expect(page).toContain(field.label);
    for (const chip of home.ats.readout.chips.flatMap((group) => group.items)) {
      expect(page).toContain(`>${chip}<`);
    }
  });

  it("flags the General page's first two lines, with the same reasons", () => {
    expect(text.lines.examples).toEqual(
      general.fixed.examples
        .slice(0, 2)
        .map(({ category, before, reason }) => ({ tag: category, text: before, reason })),
    );
  });

  it("never puts a real flagged line behind the lock", () => {
    const real = [
      ...general.fixed.examples.flatMap((example) => [example.before, example.reason]),
      ...general.free.lines.map((line) => line.text),
      ...smart.shows.lines.flatMap((line) => [line.text, line.reason]),
    ];
    expect(real).not.toContain(text.lines.locked.text);
    expect(real).not.toContain(text.lines.locked.reason);
    expect(page).not.toContain("Assisted senior staff with various tasks.");
    expect(page).toContain(text.lines.locked.note);
  });
});

describe("G11 sequences", () => {
  it("01: the file slides in, then the box shows it, then one highlight", () => {
    const frames = play(uploadFrame, UPLOAD_MS);
    const slide = frames.findIndex((frame) => frame.slide !== undefined);
    const added = frames.findIndex((frame) => frame.added);
    const highlight = frames.findIndex((frame) => frame.highlight);
    expect(frames[0]).toEqual({ slide: undefined, added: false, highlight: false });
    expect(slide).toBeGreaterThan(0);
    expect(added).toBeGreaterThan(slide);
    expect(highlight).toBeGreaterThan(added);
    expect(uploadFrame(FINISHED)).toEqual({ slide: undefined, added: true, highlight: false });
  });

  it("02 and 05: wait for the text, then end on the pages' own numbers", () => {
    expect(scoresFrame(0).started).toBe(false);
    expect(matchFrame(0).started).toBe(false);
    for (const ms of [SCORES_MS, FINISHED]) {
      expect(scoresFrame(ms).card.score).toBe(63);
      expect(scoresFrame(ms).card.bars).toEqual([41, 72, 58, 80]);
    }
    for (const ms of [MATCH_MS, FINISHED]) {
      expect(matchFrame(ms).card).toMatchObject({ score: 71, highlight: false });
    }
  });

  it("03: the homepage's states in order, the count, then the lost chips' highlight last", () => {
    const frames = play(atsViewFrame, ATS_VIEW_MS);
    expect([...new Set(frames.map(({ frame }) => frame.stage))]).toEqual([1, 2, 3, 4]);
    const counted = frames.findIndex((frame) => frame.read === ATS_READ);
    const highlight = frames.findIndex((frame) => frame.highlightLost);
    expect(frames[counted]?.frame.stage).toBe(4);
    expect(highlight).toBeGreaterThan(counted);
    expect(atsViewFrame(FINISHED)).toMatchObject({ read: ATS_READ, highlightLost: false });
  });

  it("04: line 1 and its reason, line 2 and its reason, the locked line, then its note", () => {
    const frames = play(flaggedFrame, LINES_MS);
    const order = [
      frames.findIndex((frame) => (frame.lines[0]?.typedMs ?? -1) > 0),
      frames.findIndex((frame) => frame.lines[0]?.reasonShown),
      frames.findIndex((frame) => (frame.lines[1]?.typedMs ?? -1) > 0),
      frames.findIndex((frame) => frame.lines[1]?.reasonShown),
      frames.findIndex((frame) => frame.lockedShown),
      frames.findIndex((frame) => frame.noteShown),
    ];
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
  });
});

describe("G11 sequences, 06 to 08", () => {
  it("06: Before types, the arrow, After types, then one highlight on Approve", () => {
    const frames = play(autofixFrame, AUTOFIX_MS);
    const order = [
      frames.findIndex((frame) => frame.beforeTypedMs > 0),
      frames.findIndex((frame) => frame.arrowShown),
      frames.findIndex((frame) => frame.afterShown),
      frames.findIndex((frame) => frame.afterTypedMs > 0),
      frames.findIndex((frame) => frame.highlight),
    ];
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
    expect(autofixFrame(FINISHED)).toMatchObject({ afterShown: true, highlight: false });
  });

  it("07: the three facts type one after another, the arrow, then the bullet", () => {
    const frames = play(magicWriteFrame, MAGIC_WRITE_MS);
    const order = [
      ...text.magicWrite.facts.map((_, fact) =>
        frames.findIndex((frame) => (frame.factsTypedMs[fact] ?? -1) > 0),
      ),
      frames.findIndex((frame) => frame.arrowShown),
      frames.findIndex((frame) => frame.bulletShown),
      frames.findIndex((frame) => frame.bulletTypedMs > 0),
    ];
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
  });

  it("08: oldest to newest, then the newest score counts up and its change shows", () => {
    const frames = play(historyFrame, HISTORY_MS);
    const order = [
      frames.findIndex((rows) => rows[2]?.shown),
      frames.findIndex((rows) => rows[1]?.shown),
      frames.findIndex((rows) => rows[0]?.shown),
      frames.findIndex((rows) => rows[0]?.score === 78),
      frames.findIndex((rows) => rows[0]?.changeShown),
    ];
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...order].sort((a, b) => a - b));
    expect(historyFrame(FINISHED).map(({ date, score, change }) => [date, score, change])).toEqual([
      ["12 Dec", 78, 8],
      ["8 Dec", 70, 7],
      ["3 Dec", 63, undefined],
    ]);
  });
});

describe("G11 panels 06 to 10", () => {
  it("Approve, Reject, Re-score and Download are pictures: no button, no link, no focus", () => {
    const shown = ["Approve", "Reject", "Re-score", "Download", "Download"];
    const pictures = [...page.matchAll(/<span[^>]*aria-hidden="true"[^>]*>([^<]+)<\/span>/g)]
      .map((match) => match[1] ?? "")
      .filter((words) => shown.includes(words));
    expect(pictures).toEqual(shown);
    expect(page).not.toMatch(/<(button|a)[^>]*>(Approve|Reject|Re-score|Download)</);
  });

  it("says the samples are examples, outside what waits to play", () => {
    expect(page).toContain(">Illustrative example</p>");
    expect(page).toContain(">Illustrative</p>");
  });

  it("the Magic Write bullet uses only the facts given", () => {
    const given = text.magicWrite.facts.map((fact) => fact.answer).join(" ");
    expect(text.magicWrite.bullet.text.match(/\d+/g)).toEqual(given.match(/\d+/g));
  });
});

describe("G11 panels never flash their finished state", () => {
  it("wait at their start once the script runs, as new elements, so nothing drains in view", () => {
    const waiting = { ms: FINISHED, waiting: true };
    const before = panelStage(waiting, false);
    const ready = panelStage(waiting, true);
    const playing = panelStage({ ms: 0, waiting: false }, true);
    expect(before).toMatchObject({ ms: FINISHED, waiting: true });
    expect(ready).toEqual(playing);
    expect(ready).toMatchObject({ ms: 0, waiting: false });
    expect(ready.stage).not.toBe(before.stage);
    // Playing and finishing keep the same elements: the build-up is never interrupted.
    expect(panelStage({ ms: FINISHED, waiting: false }, true).stage).toBe(ready.stage);
  });

  it("start empty: no score, no bar, no typed line, no row", () => {
    expect(uploadFrame(0)).toEqual({ slide: undefined, added: false, highlight: false });
    expect(scoresFrame(0)).toMatchObject({
      started: false,
      card: { score: 0, statusShown: false },
    });
    expect(atsViewFrame(0)).toMatchObject({ read: 0, frame: { rows: "none", result: false } });
    expect(flaggedFrame(0)).toMatchObject({ lockedShown: false, noteShown: false });
    expect(flaggedFrame(0).lines.every((line) => line.typedMs <= 0 && !line.reasonShown)).toBe(
      true,
    );
    expect(matchFrame(0)).toMatchObject({
      started: false,
      card: { score: 0, found: 0, missing: 0 },
    });
    expect(autofixFrame(0)).toMatchObject({ arrowShown: false, afterShown: false });
    expect(autofixFrame(0).beforeTypedMs).toBeLessThanOrEqual(0);
    expect(magicWriteFrame(0)).toMatchObject({ arrowShown: false, bulletShown: false });
    expect(magicWriteFrame(0).factsTypedMs.every((typed) => typed <= 0)).toBe(true);
    expect(historyFrame(0).some((session) => session.shown)).toBe(false);
  });

  it("are shown finished if the page's script never starts, and only then", () => {
    expect(page).toContain('data-page-script="waiting"');
    const run = (started: boolean) => {
      const styles: unknown[] = [];
      const window = { addEventListener: (_: string, loaded: () => void) => loaded() };
      const document = {
        querySelector: () => (started ? null : {}),
        createElement: () => ({ textContent: "" }),
        head: { appendChild: (style: unknown) => styles.push(style) },
      };
      new Function("window", "document", "setTimeout", SCRIPT_FALLBACK)(
        window,
        document,
        (later: () => void) => later(),
      );
      return styles;
    };
    expect(run(true)).toEqual([]);
    expect(run(false)).toEqual([{ textContent: expect.stringContaining("[data-reveal]") }]);
  });

  it("every timed panel uses that clock and gives what plays its key", () => {
    const folder = "components/marketing/how";
    const timed = readdirSync(folder)
      .map((name) => ({ name, code: readFileSync(`${folder}/${name}`, "utf8") }))
      .filter(({ code }) => /use(Panel)?Sequence\(/.test(code));
    expect(timed).toHaveLength(8);
    for (const { name, code } of timed) {
      expect([name, /\buseSequence\(/.test(code)]).toEqual([name, false]);
      // Upload starts as the normal empty box in the server's HTML too, so nothing is swapped.
      if (name !== "HowUpload.tsx")
        expect([name, code.includes("key={stage}")]).toEqual([name, true]);
    }
  });
});

describe("G11 page", () => {
  it("has one H1, then the sections' titles and every point in order", () => {
    expect(page.match(/<h1/g)).toHaveLength(1);
    const after = [text.ways, text.questions, text.finalCta];
    const places = [text.hero, ...sections, ...after].map(({ title }) =>
      page.indexOf(`>${title}</h`),
    );
    expect(places.every((place) => place > 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    for (const point of sections.flatMap((section) => section.points)) {
      expect(page).toContain(point);
    }
  });

  it("the level switch is a choice of one, on Entry-Level", () => {
    expect(page.match(/role="radio"/g)).toHaveLength(4);
    expect(page).toMatch(/aria-checked="true"[^>]*>Entry-Level</);
  });

  it("leads only to its own sections and the pages in the notes, in order", () => {
    const links = [...page.matchAll(/<a[^>]*href="(\/[^"]*)"[^>]*>([^<]*)</g)];
    expect(links.map((match) => [match[2], match[1]])).toEqual([
      ["Choose a file", "/contact"],
      ["Read our Privacy page", "/privacy"],
      ["See General Analysis", "/general-analysis"],
      ["See Smart Target", "/smart-target"],
      ["Contact us", "/contact"],
      ["Upload your CV", "/contact"],
    ]);
  });

  it("uses the exact answers, all closed, with the same ones in the FAQ data", () => {
    expect(text.questions.items.map((item) => item.answer)).toEqual([
      "You can upload as a guest. You create an account to see your results.",
      "PDF or DOCX, up to 2MB.",
      "No. AutoFix rewrites weak lines using what is already in your CV. Magic Write turns facts you give into a bullet. Neither invents facts.",
      "General Analysis scores your CV on its own. Smart Target compares it with one job.",
      "We don't keep your original file.",
      "Yes, as a clean, ATS-friendly PDF or DOCX in the format you uploaded.",
    ]);
    expect(page.match(/aria-expanded="false"/g)).toHaveLength(6);
    const data = /<script type="application\/ld\+json">(.*?)<\/script>/.exec(page)?.[1] ?? "";
    for (const { question, answer } of text.questions.items) {
      expect(data).toContain(question);
      expect(data).toContain(answer);
    }
  });

  it("has the notes' title, description, address and share image; its nav link is active", () => {
    expect(metadata.title).toBe("How it works | Gradea");
    expect(metadata.description).toBe(
      "See every Gradea feature in the order you meet it: upload, scores, ATS view, flagged lines, Smart Target, AutoFix, Magic Write, re-score and download.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/how-it-works" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/how-it-works");
    expect(navCurrent("/how-it-works")).toBe("howItWorks");
  });

  it("uses tokens only, and only the pill row scrolls", () => {
    const folder = "components/marketing/how";
    for (const file of readdirSync(folder).filter((name) => name.endsWith(".css"))) {
      const css = readFileSync(`${folder}/${file}`, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
      expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b|rgba?\(/i);
      const scrolls = css.match(/overflow(-[xy])?: (auto|scroll)/g) ?? [];
      expect(scrolls).toEqual(file === "HowHero.module.css" ? ["overflow-x: auto"] : []);
    }
  });
});
