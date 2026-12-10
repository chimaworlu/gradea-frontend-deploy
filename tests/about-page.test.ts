import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/about/page";
import sitemap from "../app/sitemap";
import { AboutPage } from "../components/marketing/about/AboutPage";
import { getContent } from "../lib/content";
import {
  ABOUT_HERO_MS,
  CV_LINES,
  STACK_MS,
  aboutHeroFrame,
  stackFrame,
} from "../lib/marketing/about";
import { navCurrent } from "../lib/marketing/links";
import { FINISHED } from "../lib/marketing/sequence";

// G8 About page, batch 1 (Build Plan Phase 9, G8 notes): the exact copy and its rules, the links,
// and the CV stack's order. Every panel waits at its start, so nothing finished shows first.

const text = getContent("marketing/about");
const { sample } = getContent("marketing/general-analysis");
const page = renderToStaticMarkup(createElement(AboutPage))
  .replaceAll("&#x27;", "'")
  .replaceAll("&quot;", '"')
  .replaceAll("&amp;", "&");

/** Every 20ms of a sequence, so the order is checked without knowing its times. */
function play<T>(frame: (ms: number) => T, totalMs: number): T[] {
  return Array.from({ length: Math.ceil(totalMs / 20) + 2 }, (_, step) => frame(step * 20));
}

/** Every string in a content section. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (typeof value === "object" && value !== null) return Object.values(value).flatMap(strings);
  return [];
}

describe("G8 page basics", () => {
  it("has the notes' title, description and address, one H1, and is in the sitemap", () => {
    expect(metadata.title).toBe("About Gradea | Gradea");
    expect(metadata.description).toBe(
      "Gradea is a CV optimization system built by a job seeker: grade your CV, fix weak lines, tailor it to a job and track your progress.",
    );
    expect(metadata.alternates?.canonical).toBe("/about");
    expect(page.match(/<h1/g)).toHaveLength(1);
    expect(sitemap().map(({ url }) => new URL(url).pathname)).toContain("/about");
    // About is in the footer only: no nav link is active on it.
    expect(navCurrent("/about")).toBeUndefined();
  });
});

describe("G8 copy", () => {
  const shown = [text.hero, text.why, text.does, text.audiences];

  it("is the notes' exact copy, all of it on the page", () => {
    expect(text.hero).toMatchObject({
      eyebrow: "About",
      title: "About Gradea",
      line: "A CV optimization system, built by someone who was job hunting too.",
    });
    expect(text.hero.steps.map((step) => `${step.number} ${step.label}`)).toEqual([
      "01 Grade",
      "02 Fix",
      "03 Tailor",
      "04 Track",
    ]);
    expect(text.why.cards).toEqual([
      "Marketing Coordinator",
      "Events Manager",
      "Operations Associate",
    ]);
    const ignored = new Set([
      ...text.does.steps.flatMap((step) => [step.icon, step.page]),
      ...text.audiences.items.map((item) => item.icon),
      text.why.score,
    ]);
    for (const words of shown.flatMap(strings).filter((words) => !ignored.has(words))) {
      expect(page).toContain(words);
    }
    expect(page).toContain("Score 78");
  });

  it("the hero card is the General page's sample, with the notes' numbers", () => {
    expect([sample.label, sample.note, sample.score, sample.status, sample.detail]).toEqual([
      "Sample CV",
      "Illustrative score",
      63,
      "Needs a few fixes",
      "Small changes to these lines can lift the grade a lot.",
    ]);
    expect(sample.categories.map(({ name, score }) => [name, score])).toEqual([
      ["Impact & Achievements", 41],
      ["Brevity & Style", 72],
      ["Leadership & Growth Signals", 58],
      ["ATS & Formatting", 80],
    ]);
  });

  it("uses full sentences: no colons, semicolons or dashes in the page's copy", () => {
    for (const words of shown.flatMap(strings)) expect(words).not.toMatch(/[:;\u2013\u2014]/);
  });

  it("What Gradea does covers fixing, Smart Target and re-scoring, not only problems", () => {
    const steps = text.does.steps.map((step) => step.text).join(" ");
    for (const part of [
      "grade",
      "flagged with a reason",
      "AutoFix",
      "Magic Write",
      "Smart Target",
      "Re-score",
    ]) {
      expect(steps).toContain(part);
    }
  });
});

describe("G8 links", () => {
  it("the steps lead to General Analysis, How it works, Smart Target and How it works", () => {
    const links = [...page.matchAll(/<a[^>]*href="(\/[^"]*)"[^>]*>([^<]*)</g)];
    expect(links.map((match) => [match[2], match[1]])).toEqual([
      ["General Analysis", "/general-analysis"],
      ["How it works", "/how-it-works"],
      ["Smart Target", "/smart-target"],
      ["How it works", "/how-it-works"],
    ]);
  });
});

describe("G8 hero card", () => {
  it("fades in first, then the ring and bars count to the sample's scores", () => {
    const frames = play(aboutHeroFrame, ABOUT_HERO_MS);
    expect(frames[0]).toMatchObject({ cardShown: false, card: { score: 0, statusShown: false } });
    const shown = frames.findIndex((frame) => frame.cardShown);
    const counting = frames.findIndex((frame) => frame.card.score > 0);
    expect(shown).toBeGreaterThan(0);
    expect(counting).toBeGreaterThan(shown);
    expect(aboutHeroFrame(FINISHED).card).toMatchObject({
      score: sample.score,
      bars: sample.categories.map((category) => category.score),
    });
  });
});

describe("G8 CV stack", () => {
  const frames = play(stackFrame, STACK_MS);
  const when = (test: (frame: ReturnType<typeof stackFrame>) => boolean) => frames.findIndex(test);

  it("starts empty: no card, no line, no score", () => {
    const start = stackFrame(0);
    expect(start.cards.some((card) => card.shown || card.lines.some(Boolean))).toBe(false);
    expect(start).toMatchObject({ pillShown: false, score: 0 });
  });

  it("lands the cards in order, each one's lines top to bottom as it lands, the score last", () => {
    const landed = text.why.cards.map((_, card) =>
      when((frame) => frame.cards[card]?.shown === true),
    );
    expect(landed[0]).toBeGreaterThan(0);
    expect(landed).toEqual([...new Set(landed)].sort((a, b) => a - b));
    text.why.cards.forEach((_, card) => {
      const lines = CV_LINES.map((_, line) =>
        when((frame) => frame.cards[card]?.lines[line] === true),
      );
      expect(lines[0]).toBe(landed[card]);
      expect(lines).toEqual([...new Set(lines)].sort((a, b) => a - b));
    });
    const pill = when((frame) => frame.pillShown);
    const counting = when((frame) => frame.score > 0);
    const lastLine = when((frame) => frame.cards.every((card) => card.lines.every(Boolean)));
    expect(pill).toBeGreaterThanOrEqual(lastLine);
    expect(counting).toBeGreaterThan(pill);
    expect(stackFrame(FINISHED)).toMatchObject({ pillShown: true, score: text.why.sampleScore });
  });

  it("draws the first card at the back and the last at the front, in that order on the page", () => {
    const names = [...page.matchAll(/--card:(\d+)[^>]*><p[^>]*>([^<]+)</g)].map((match) => [
      match[2],
      Number(match[1]),
    ]);
    expect(names).toEqual(text.why.cards.map((name, card) => [name, card]));
    const css = readFileSync("components/marketing/about/About.module.css", "utf8");
    expect(css).toMatch(/\.cv \{[^}]*z-index: var\(--card\);/);
  });
});

describe("G8 panels never flash their finished state", () => {
  it("wait in the page itself, hidden only when motion is allowed, with the script fallback", () => {
    expect(page.match(/data-reveal="waiting"/g)?.length).toBeGreaterThanOrEqual(2);
    expect(page).toContain('data-page-script="waiting"');
    const css = readFileSync("components/marketing/about/About.module.css", "utf8").replace(
      /\r\n/g,
      "\n",
    );
    const hidden = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
    expect(hidden).toMatch(
      /\.cardIn\[data-reveal="waiting"\],\n\s*\.stack\[data-reveal="waiting"\] \{\n\s*opacity: 0;/,
    );
  });

  it("the timed panels use the panel clock, which swaps to their start as new elements", () => {
    for (const name of ["AboutHero", "AboutWhy"]) {
      const code = readFileSync(`components/marketing/about/${name}.tsx`, "utf8");
      expect([name, code.includes("usePanelSequence("), code.includes("key={stage}")]).toEqual([
        name,
        true,
        true,
      ]);
      expect([name, /\buseSequence\(/.test(code)]).toEqual([name, false]);
    }
  });
});
