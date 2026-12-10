import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { metadata } from "../app/(marketing)/about/page";
import sitemap from "../app/sitemap";
import { FounderPhoto } from "../components/marketing/about/AboutFounder";
import { AboutPage } from "../components/marketing/about/AboutPage";
import { ABOUT_FOUNDER_PHOTO } from "../lib/config";
import { getContent } from "../lib/content";
import {
  ABOUT_HERO_MS,
  CV_LINES,
  SCORE_MS,
  STACK_MS,
  aboutHeroFrame,
  scoreFrame,
  stackFrame,
} from "../lib/marketing/about";
import { navCurrent } from "../lib/marketing/links";
import { FINISHED_STYLE } from "../lib/marketing/script-fallback";
import { FINISHED } from "../lib/marketing/sequence";

// G8 About page (Build Plan Phase 9, G8 notes): the exact copy and its rules, the links, the CV
// stack's and the score panel's order, and the founder photo setting. Every panel waits at its
// start, so nothing finished shows first.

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
  const shown = [
    text.hero,
    text.why,
    text.does,
    text.audiences,
    text.score,
    text.ai,
    text.believe,
    text.promise,
    text.founder,
    text.community,
    text.finalCta,
  ];
  /** Keys, icons, tones, addresses and screen-reader templates: not page copy. */
  const notCopy = new Set([
    ...text.does.steps.flatMap((step) => [step.icon, step.page]),
    ...text.audiences.items.map((item) => item.icon),
    ...text.ai.items.map((item) => item.icon),
    ...[...text.score.rows, text.score.job].map((row) => row.tone),
    ...text.founder.links.flatMap((link) => [link.network, link.url]),
    text.why.score,
    text.score.outOf,
    text.founder.linkLabel,
  ]);
  const copy = shown.flatMap(strings).filter((words) => !notCopy.has(words));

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
    for (const words of copy) expect(page).toContain(words);
    expect(page).toContain("Score 78");
    expect(text.finalCta).toEqual({
      title: "Check your CV for free.",
      line: "Free to start. Your original file is never kept.",
      button: "Get started free",
    });
    expect(text.community.title).toBe("Follow the Gradea WhatsApp channel");
    expect([text.founder.name, text.founder.role, text.founder.title, text.founder.place]).toEqual([
      "Chima Worlu",
      "Founder",
      "Product Designer & Design Engineer",
      "Lagos, Nigeria",
    ]);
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
    for (const words of copy) expect(words).not.toMatch(/[:;\u2013\u2014]/);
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
  it("lead only to the pages in the notes, in order", () => {
    const links = [...page.matchAll(/<a[^>]*href="(\/[^"]*)"[^>]*>([^<]*)</g)];
    expect(links.map((match) => [match[2], match[1]])).toEqual([
      ["General Analysis", "/general-analysis"],
      ["How it works", "/how-it-works"],
      ["Smart Target", "/smart-target"],
      ["How it works", "/how-it-works"],
      ["Read our Privacy page", "/privacy"],
      ["Get started free", "/contact"],
    ]);
  });

  it("the founder's LinkedIn and X and the WhatsApp channel open in a new tab, each named", () => {
    const outside = [...page.matchAll(/<a([^>]*)href="(https:[^"]*)"([^>]*)>/g)].map(
      (match) => `${match[1]} ${match[3]}`,
    );
    const hrefs = [...page.matchAll(/<a[^>]*href="(https:[^"]*)"/g)].map((match) => match[1]);
    expect(hrefs).toEqual([
      "https://www.linkedin.com/in/chima-worlu",
      "https://x.com/chimaworlu_",
      "https://whatsapp.com/channel/0029Vb9l1w90VycF1ZX3wA1h",
    ]);
    for (const attributes of outside) {
      expect(attributes).toContain('target="_blank"');
      expect(attributes).toContain('rel="noopener noreferrer"');
    }
    expect(outside[0]).toContain('aria-label="Chima Worlu on LinkedIn"');
    expect(outside[1]).toContain('aria-label="Chima Worlu on X"');
    expect(page).toContain(">Join the channel</a>");
  });
});

describe("G8 founder photo", () => {
  it("is a neutral icon until one setting points at an image, then that image", () => {
    expect(ABOUT_FOUNDER_PHOTO).toBeNull();
    const placeholder = renderToStaticMarkup(createElement(FounderPhoto, { src: null }));
    expect(placeholder).toContain("<svg");
    expect(placeholder).not.toContain("<img");
    const photo = renderToStaticMarkup(
      createElement(FounderPhoto, { src: "/marketing/founder.jpg" }),
    );
    expect(photo).toMatch(/<img[^>]*alt="Chima Worlu"/);
    expect(photo).toContain("founder.jpg");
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

describe("G8 How we score", () => {
  it("uses the General page's category names, and the job sample as drawn", () => {
    expect(text.score.rows.map((row) => row.name)).toEqual(
      sample.categories.map((category) => category.name),
    );
    expect(text.score.rows.map((row) => row.score)).toEqual([41, 72, 58, 80]);
    expect(text.score.job).toMatchObject({ name: "Job relevancy", score: 64 });
    expect(text.score.jobLabel).toBe("For a specific job, with Smart Target");
  });

  it("starts empty, then the rows top to bottom, each counting, then the label and the job", () => {
    const start = scoreFrame(0);
    expect(start.rows.some((row) => row.shown || row.value > 0)).toBe(false);
    expect(start).toMatchObject({ jobLabelShown: false, job: { shown: false, value: 0 } });
    const frames = play(scoreFrame, SCORE_MS);
    const rows = text.score.rows.map((_, row) =>
      frames.findIndex((frame) => frame.rows[row]?.shown === true),
    );
    const order = [
      ...rows,
      frames.findIndex((frame) => frame.jobLabelShown),
      frames.findIndex((frame) => frame.job.shown),
    ];
    expect(order[0]).toBeGreaterThan(0);
    expect(order).toEqual([...new Set(order)].sort((a, b) => a - b));
    const end = scoreFrame(FINISHED);
    expect(end.rows.map((row) => row.value)).toEqual(text.score.rows.map((row) => row.score));
    expect(end.job.value).toBe(64);
  });
});

describe("G8 panels never flash their finished state", () => {
  it("wait in the page itself, hidden only when motion is allowed, with the script fallback", () => {
    expect(page.match(/data-reveal="waiting"/g)?.length).toBeGreaterThanOrEqual(3);
    expect(page).toContain('data-page-script="waiting"');
    const css = readFileSync("components/marketing/about/About.module.css", "utf8").replace(
      /\r\n/g,
      "\n",
    );
    const hidden = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"));
    expect(hidden).toMatch(
      /\.cardIn\[data-reveal="waiting"\],\n\s*\.stack\[data-reveal="waiting"\],\n\s*\.scoreBody\[data-reveal="waiting"\] \{\n\s*opacity: 0;/,
    );
    // The belief rules wait undrawn only while motion is allowed, and are drawn without JavaScript.
    expect(hidden).toMatch(
      /\[data-reveal-group="waiting"\] \.belief::before \{\n\s*transform: scaleX\(0\);/,
    );
    expect(FINISHED_STYLE).toContain("[data-reveal-item]::before{transform:none!important}");
  });

  it("the timed panels use the panel clock, which swaps to their start as new elements", () => {
    for (const name of ["AboutHero", "AboutWhy", "AboutScore"]) {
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
