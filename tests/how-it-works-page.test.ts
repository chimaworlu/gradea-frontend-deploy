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
  LINES_MS,
  MATCH_MS,
  SCORES_MS,
  UPLOAD_MS,
  atsViewFrame,
  flaggedFrame,
  goToSection,
  matchFrame,
  readingSection,
  scoresFrame,
  uploadFrame,
} from "../lib/marketing/how-it-works";
import { navCurrent } from "../lib/marketing/links";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import { FINISHED } from "../lib/marketing/sequence";

// G11 How it works page, batch 1 (Build Plan Phase 9, G11 notes): the pills and their sections, the
// plan tags against the Pricing table, the locked line, and each panel's order.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const text = getContent("marketing/how-it-works");
const general = getContent("marketing/general-analysis");
const smart = getContent("marketing/smart-target");
const home = getContent("marketing/home");
const page = renderToStaticMarkup(createElement(HowItWorksPage))
  .replaceAll("&#x27;", "'")
  .replaceAll("&quot;", '"')
  .replaceAll("&amp;", "&");
const sections = [text.upload, text.scores, text.ats, text.lines, text.match];

/** Every 20ms of a sequence, so the order is checked without knowing its times. */
const play = <Frame>(frameAt: (ms: number) => Frame, total: number) =>
  Array.from({ length: Math.ceil(total / 20) + 1 }, (_, step) => frameAt(step * 20));

describe("G11 pills", () => {
  it("has ten, in order, each with one section to go to, 06 to 10 included", () => {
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
      text.hero.pills.slice(0, sections.length).map(({ id, number }) => ({ id, number })),
    );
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
  it("match the Pricing table: both tags where the plans differ, Free where they are the same", () => {
    const { rows, free, pro } = getContent("marketing/pricing").compare;
    const tagsFor = (feature: string) => {
      const row = rows.find((item) => item.feature === feature);
      if (row === undefined) throw new Error(`Pricing has no row "${feature}".`);
      expect(row.free.kind).not.toBe("none");
      return row.free.kind === row.pro.kind && row.free.text === row.pro.text
        ? [free]
        : [free, pro];
    };
    expect(text.scores.tags).toEqual(tagsFor("Scores and issue counts"));
    expect(text.lines.tags).toEqual(tagsFor("Feedback on flagged lines"));
    expect(text.match.tags).toEqual(tagsFor("Smart Target scans"));
    expect(text.upload.tags).toEqual([free]);
    expect(text.ats.tags).toEqual([free]);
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

describe("G11 page", () => {
  it("has one H1, then the sections' titles and every point in order", () => {
    expect(page.match(/<h1/g)).toHaveLength(1);
    const places = [text.hero, ...sections].map(({ title }) => page.indexOf(`>${title}</h`));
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

  it("only leads to its own sections and, for an upload, to Contact", () => {
    const links = [...page.matchAll(/href="([^"]*)"/g)].map((match) => match[1] ?? "");
    expect(new Set(links.filter((link) => !link.startsWith("#")))).toEqual(new Set(["/contact"]));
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
