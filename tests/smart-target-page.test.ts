import { readdirSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { metadata } from "../app/(marketing)/smart-target/page";
import sitemap from "../app/sitemap";
import { JobComposer } from "../components/marketing/JobComposer";
import { SmartFree } from "../components/marketing/smart/SmartFree";
import { SmartHero } from "../components/marketing/smart/SmartHero";
import { SmartTargetPage } from "../components/marketing/smart/SmartTargetPage";
import { getContent } from "../lib/content";
import { FREE_LOCKED, FREE_OPEN } from "../lib/marketing/free-demo";
import { SHARE_IMAGE } from "../lib/marketing/metadata";
import { FINISHED } from "../lib/marketing/sequence";
import {
  LINK_MS,
  SHOWS_MS,
  SMART_CARD_MS,
  SMART_FREE_MS,
  SMART_FREE_TIMES,
  SMART_HERO_MS,
  TAILORED_MS,
  linkFrame,
  showsFrame,
  smartFreeFrame,
  smartHeroFrame,
  tailoredFrame,
} from "../lib/marketing/smart-target";

// G3 Smart Target page (Build Plan Phase 9): what Free may see, the order of each sequence, the
// finished state, the temporary links, the exact answers and the page's search data.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const text = getContent("marketing/smart-target");
const html = (element: Parameters<typeof renderToStaticMarkup>[0]) =>
  renderToStaticMarkup(element).replaceAll("&#x27;", "'").replaceAll("&amp;", "&");
const markup = html(createElement(SmartTargetPage));

const moments = (total: number) =>
  Array.from({ length: Math.ceil(total / 10) + 1 }, (_, index) => index * 10);
/** The values a sequence goes through, without repeats. */
const runs = <T>(values: T[]) => values.filter((value, index) => value !== values[index - 1]);
const inOrder = (times: number[]) => {
  expect(times).toEqual([...times].sort((a, b) => a - b));
  expect(new Set(times).size).toBe(times.length);
};

describe("G3 What Free shows: tier gating (PRD Section 12.2, FR-36)", () => {
  const free = html(createElement(SmartFree));

  it("never holds a missing keyword's name, in its HTML or its content", () => {
    expect(text.match.missing).toHaveLength(3);
    for (const name of text.match.missing) {
      expect(free.toLowerCase()).not.toContain(name.toLowerCase());
      expect(JSON.stringify(text.free).toLowerCase()).not.toContain(name.toLowerCase());
    }
  });

  it("shows missing keywords as a number and that many identical Locked chips", () => {
    const chips = [...free.matchAll(/data-kind="locked">(.*?)<\/span>/g)].map((match) =>
      (match[1] ?? "").replace(/<[^>]*>/g, ""),
    );
    expect(chips).toEqual([text.free.lockedChip, text.free.lockedChip]);
    expect(free).toContain(`${text.free.missingLabel} 2`);
    expect(free).toContain(text.free.missingNote);
    expect(free).toContain(">Budgeting<");
  });

  it("counts add up to the hero's match, and the three other groups are marked locked", () => {
    const sum = (key: "found" | "total") =>
      text.free.groups.reduce((all, group) => all + group[key], 0);
    expect(sum("found")).toBe(text.match.found.length);
    expect(sum("total") - sum("found")).toBe(text.match.missing.length);
    expect(free.match(new RegExp(`>${text.free.locked}<`, "g"))).toHaveLength(3);
  });
});

describe("G3 sequences", () => {
  it("hero composer: the job types, the pointer picks From a link, the link types, the helper line", () => {
    const frames = moments(SMART_HERO_MS).map((ms) => smartHeroFrame(ms));
    expect(runs(frames.map((frame) => frame.composer.source))).toEqual(["paste", "link"]);
    expect(runs(frames.map((frame) => frame.composer.pointer.shown))).toEqual([false, true, false]);
    const paste = frames.filter((frame) => frame.composer.source === "paste");
    expect(paste.at(-1)?.composer.typed).toBe(text.hero.sampleJob);
    // Two or three short lines, so it finishes quickly.
    expect(text.hero.sampleJob.split("\n")).toHaveLength(3);
    for (const { composer } of frames) {
      if (composer.helperShown) expect(composer.typed).toBe(text.hero.sampleLink);
    }
    expect(smartHeroFrame(FINISHED)).toMatchObject({
      composer: { source: "link", typed: text.hero.sampleLink, helperShown: true },
      score: 71,
      found: 4,
      missing: 3,
      highlight: false,
    });
  });

  it("hero card: plays from load beside the typing, ring then Found then Missing, in about 2 seconds", () => {
    // It starts with the composer, not after it.
    expect(smartHeroFrame(100).score).toBeGreaterThan(0);
    expect(SMART_CARD_MS).toBeGreaterThan(1800);
    expect(SMART_CARD_MS).toBeLessThan(2300);
    expect(smartHeroFrame(SMART_CARD_MS)).toMatchObject({
      score: 71,
      found: 4,
      missing: 3,
      composer: { source: "paste" },
    });
    const frames = moments(SMART_HERO_MS).map((ms) => smartHeroFrame(ms));
    for (const frame of frames) {
      if (frame.found > 0) expect(frame.score).toBe(71);
      if (frame.missing > 0) expect(frame.found).toBe(4);
      // The tab change leaves the card as it is.
      if (frame.composer.source === "link") {
        expect([frame.score, frame.found, frame.missing]).toEqual([71, 4, 3]);
      }
    }
    expect(runs(frames.map((frame) => frame.highlight))).toEqual([false, true, false]);
  });

  it("hero card: its text and headings are there from the first paint; only the ring and rows wait", () => {
    const hero = html(createElement(SmartHero));
    const card = hero.slice(hero.indexOf(text.match.label));
    expect(card).not.toContain('data-shown="false"');
    expect(card.match(/data-reveal="waiting"/g)).toHaveLength(3);
    expect(card).toMatch(/class="[^"]*ring[^"]*" data-reveal="waiting"/);
    expect(card.match(/<ul class="[^"]*" data-reveal="waiting"/g)).toHaveLength(2);
    expect(card).toContain(`>${text.match.status}<`);
  });

  it("paste a link: link, helper, arrow, job, its lines, tints one by one, caption, logos", () => {
    const first = (pick: (frame: ReturnType<typeof linkFrame>) => boolean) =>
      moments(LINK_MS).find((ms) => pick(linkFrame(ms))) ?? -1;
    inOrder([
      first((frame) => frame.typedMs >= 0),
      first((frame) => frame.helperShown),
      first((frame) => frame.arrowShown),
      first((frame) => frame.jobShown),
      ...[1, 2, 3].map((count) => first((frame) => frame.lines === count)),
      ...[1, 2, 3, 4].map((count) => first((frame) => frame.tints === count)),
      first((frame) => frame.captionShown),
      first((frame) => frame.logosShown),
    ]);
    const keywords = text.link.lines.flat().filter((part) => part.keyword !== "");
    expect(keywords.map((part) => [part.text, part.keyword])).toEqual([
      ["event planning", "found"],
      ["budgeting", "found"],
      ["vendor management", "found"],
      ["sponsorship", "missing"],
    ]);
  });

  it("what your match shows: badge 1 and the score, badge 2 and keywords, badge 3 and lines", () => {
    for (const ms of moments(SHOWS_MS)) {
      const frame = showsFrame(ms);
      if (frame.badges.keywords) expect(frame.score).toBe(71);
      if (frame.found > 0) expect(frame.badges.keywords).toBe(true);
      if (frame.badges.lines) expect([frame.found, frame.missing]).toEqual([4, 3]);
      frame.lines.slice(1).forEach((line, index) => {
        if (line.typedMs >= 0) expect(frame.lines[index]?.reasonShown).toBe(true);
      });
    }
    expect(showsFrame(SHOWS_MS).lines.every((line) => line.reasonShown)).toBe(true);
  });

  it("tailored: Before types, its reason, the arrow, After types, its note; then the next row", () => {
    const first = (
      row: number,
      pick: (frame: ReturnType<typeof tailoredFrame>[number]) => boolean,
    ) =>
      moments(TAILORED_MS).find((ms) => {
        const frame = tailoredFrame(ms)[row];
        return frame !== undefined && pick(frame);
      }) ?? -1;
    inOrder(
      [0, 1, 2].flatMap((row) => [
        first(row, (frame) => frame.beforeShown),
        first(row, (frame) => frame.beforeTypedMs >= 0),
        first(row, (frame) => frame.reasonShown),
        first(row, (frame) => frame.arrowShown),
        first(row, (frame) => frame.typedMs >= 0),
        first(row, (frame) => frame.noteShown),
      ]),
    );
  });

  it("free: counts, the group, its keywords, lines, AutoFix once, the locked part, the pointer", () => {
    const at = SMART_FREE_TIMES;
    inOrder([at.open, at.found, at.missing, at.highlightAt, at.teaser, at.pointer, at.lockedClick]);
    const frames = moments(SMART_FREE_MS).map((ms) => smartFreeFrame(ms));
    expect(runs(frames.map((frame) => frame.open))).toEqual([FREE_OPEN, FREE_LOCKED, FREE_OPEN]);
    expect(runs(frames.map((frame) => frame.highlight))).toEqual([false, true, false]);
    // The locked view holds for about two seconds or a little more.
    expect(at.back - at.lockedClick).toBeGreaterThanOrEqual(2000);
    expect(smartFreeFrame(FINISHED)).toMatchObject({
      counts: 4,
      openShown: true,
      teaserShown: true,
      open: FREE_OPEN,
      pointer: { shown: false },
    });
  });
});

describe("G3 page", () => {
  const hrefs = (label: string) =>
    [...markup.matchAll(/<a[^>]*href="([^"]*)"[^>]*>((?:(?!<\/a>).)*)<\/a>/g)]
      .filter((match) => (match[2] ?? "").replace(/<[^>]*>/g, "").trim() === label)
      .map((match) => match[1]);

  it("has one H1 and every section in order", () => {
    expect(markup.match(/<h1/g)).toHaveLength(1);
    const places = [
      text.hero.title,
      text.link.title,
      text.shows.title,
      text.tailored.title,
      text.free.title,
      text.questions.title,
      text.generalBand.title,
      text.finalCta.title,
    ].map((title) => markup.search(new RegExp(`<h[12][^>]*>${title.replace(/[.?]/g, "\\$&")}<`)));
    expect(places.every((place) => place > 0)).toBe(true);
    inOrder(places);
  });

  it("has the Job-specific composer, empty, with its own placeholder and no General switch", () => {
    expect(markup).toContain('placeholder="Paste the job description here"');
    expect(markup).not.toContain("Drag your CV here");
    expect(markup).not.toContain('data-mode="general"');
    // The demo's samples are placeholders, never the field's value.
    const demo = html(
      createElement(JobComposer, {
        demo: {
          source: "link",
          typed: "careers.bright",
          helperShown: false,
          pointer: { shown: true, pressed: false },
        },
      }),
    );
    expect(demo).toMatch(/<input[^>]*placeholder="careers\.bright"/);
    expect(demo).not.toMatch(/ value=/);
  });

  it("sends Match my CV and Add your CV to Contact, PRO to Pricing, the band to General Analysis", () => {
    expect(hrefs(text.finalCta.button)).toEqual(["/contact", "/contact"]);
    expect(hrefs("Add your CV")).toEqual(["/contact"]);
    expect(hrefs(text.free.getPro)).toEqual(["/pricing"]);
    expect(hrefs(text.free.unlock)).toEqual(["/pricing"]);
    expect(hrefs(text.generalBand.button)).toEqual(["/general-analysis"]);
    expect(hrefs(text.questions.contact)).toEqual(["/contact"]);
  });

  it("is finished in the HTML, before any script", () => {
    expect(markup).not.toContain('data-shown="false" data-reveal');
    for (const { before, after, reason, note } of text.tailored.examples) {
      for (const line of [before, after, reason, note]) expect(markup).toContain(line);
    }
    expect(markup).toContain('stroke-dashoffset="29"');
  });

  it("uses the exact answers, all closed", () => {
    expect(text.questions.items.map((item) => item.answer)).toEqual([
      "It compares your CV with one job and shows the keywords you hit and miss, plus the lines to tailor.",
      "Yes, from Greenhouse, Lever, BambooHR, Workable or Ashby. From any other site, paste the description.",
      "One a month. PRO has no limit.",
      "Your match score, the keywords you hit and how many are missing. PRO shows which ones are missing.",
      "It is kept with your scan so AutoFix can use it, and deleted when you delete the scan or your account. We never use the job description to train AI models.",
      "No. AutoFix only rewrites what is in your CV. Add a missing keyword only if it is true.",
    ]);
    expect(markup.match(/aria-expanded="false"/g)).toHaveLength(6);
  });

  it("has the title, description, address and share image from the notes, and is in the sitemap", () => {
    expect(metadata.title).toBe("Smart Target: match your CV to a job | Gradea");
    expect(metadata.description).toBe(
      "Add a job description or link and see which keywords your CV hits and misses, with the lines to tailor.",
    );
    expect(metadata.alternates).toEqual({ canonical: "/smart-target" });
    expect(metadata.openGraph).toMatchObject({ images: [{ url: SHARE_IMAGE.url }] });
    expect(sitemap().map((entry) => entry.url)).toContain("https://usegradea.com/smart-target");
  });
});

describe("G3 styles", () => {
  const folder = "components/marketing/smart";
  const sheets = readdirSync(folder)
    .filter((file) => file.endsWith(".css"))
    .map((file) =>
      readFileSync(`${folder}/${file}`, "utf8")
        .replace(/\r\n/g, "\n")
        .replace(/\/\*[\s\S]*?\*\//g, ""),
    );

  it("uses tokens only, scrolls nowhere, and hides what waits only when motion is allowed", () => {
    for (const css of sheets) {
      expect(css).not.toMatch(/\d+px|#[0-9a-f]{3,8}\b|rgba?\(/i);
      expect(css).not.toMatch(/overflow(-[xy])?: (auto|scroll)/);
      const outside = css.replace(
        /\n@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g,
        "",
      );
      expect(outside).not.toMatch(/data-reveal="waiting"/);
    }
  });
});
