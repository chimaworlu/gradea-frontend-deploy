import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { nextTab, type HeroMode } from "../components/marketing/home/hero-tabs";
import { HomeHero, heroTitleWords } from "../components/marketing/home/HomeHero";
import { peekReducer } from "../components/marketing/home/HeroModeToggle";
import { homeMetadata } from "../components/marketing/home/HomePage";
import { getContent } from "../lib/content";
import {
  HOMEPAGE_AT_ROOT,
  HOMEPAGE_PREVIEW_PATH,
  MARKETING_APP_LINKED,
} from "../lib/marketing/links";

// G1 Hero (Build Plan Phase 9): the mode switch, the composers and the temporary links.

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => undefined }) }));

const text = getContent("marketing/home").hero;
const html = (mode: HeroMode) =>
  renderToStaticMarkup(createElement(HomeHero, { mode, onModeChange: () => undefined })).replaceAll(
    "&#x27;",
    "'",
  );

/** The href of the link whose visible text includes this label. */
function hrefOf(markup: string, label: string): string | undefined {
  return new RegExp(`<a[^>]*href="([^"]*)"[^>]*>(?:(?!</a>).)*${label}`).exec(markup)?.[1];
}

describe("G1 hero", () => {
  it("has one H1, the line, and General selected by default with the drop zone", () => {
    const general = html("general");
    expect(general.match(/<h1/g)).toHaveLength(1);
    const heading = /<h1[^>]*>(.*?)<\/h1>/.exec(general)?.[1] ?? "";
    expect(heading.replace(/<[^>]*>/g, "")).toBe(text.title);
    expect(general).toContain(`>${text.line}<`);
    expect(general).toMatch(new RegExp(`aria-selected="true"[^>]*>${text.modes.general}<`));
    expect(general).toMatch(new RegExp(`aria-selected="false"[^>]*>${text.modes.jobSpecific}<`));
    expect(general).toContain(`>${text.general.drop}<`);
    expect(general).not.toContain(text.job.match);
  });

  it("Job-specific swaps in Paste text and From a link, Add your CV and Match my CV", () => {
    const job = html("jobSpecific");
    expect(job).toMatch(new RegExp(`aria-selected="true"[^>]*>${text.modes.jobSpecific}<`));
    expect(job).toMatch(new RegExp(`aria-selected="true"[^>]*>${text.job.tabs.paste}<`));
    expect(job).toContain(`>${text.job.tabs.link}<`);
    expect(job).toContain(`aria-label="${text.job.pasteLabel}"`);
    expect(job).toContain(text.job.addCv);
    expect(job).toContain(text.job.match);
    expect(job).not.toContain(text.general.drop);
    // The composer is keyed by mode, so a switch draws it fresh (the fade).
    expect(job).toContain('data-hero-mode="jobSpecific"');
  });

  it("every way in goes to Contact until the app is linked; the data link goes to Privacy", () => {
    expect(MARKETING_APP_LINKED).toBe(false);
    expect(hrefOf(html("general"), text.general.choose)).toBe("/contact");
    const job = html("jobSpecific");
    expect(hrefOf(job, text.job.addCv)).toBe("/contact");
    expect(hrefOf(job, text.job.match)).toBe("/contact");
    expect(hrefOf(job, text.privacyLink)).toBe("/privacy");
    expect(job).toContain(`>${text.reassurance}<`);
  });

  it("marks the control that Try it with your CV focuses, in each mode", () => {
    expect(html("general").match(/data-hero-focus=/g)).toHaveLength(1);
    expect(html("jobSpecific").match(/data-hero-focus=/g)).toHaveLength(1);
  });

  it("arrow keys move along the switch and wrap; other keys do nothing", () => {
    const modes: HeroMode[] = ["general", "jobSpecific"];
    expect(nextTab(modes, "general", "ArrowRight")).toBe("jobSpecific");
    expect(nextTab(modes, "jobSpecific", "ArrowRight")).toBe("general");
    expect(nextTab(modes, "general", "ArrowLeft")).toBe("jobSpecific");
    expect(nextTab(modes, "jobSpecific", "Home")).toBe("general");
    expect(nextTab(modes, "general", "Enter")).toBeUndefined();
  });
});

describe("where G1 lives", () => {
  it("is a preview at /home, kept out of search, while G12 stays at /", () => {
    expect(HOMEPAGE_PREVIEW_PATH).toBe("/home");
    expect(HOMEPAGE_AT_ROOT).toBe(false);
    expect(homeMetadata(true).robots).toEqual({ index: false, follow: false });
    expect(homeMetadata(false).robots).toBeUndefined();
    expect(homeMetadata(false).title).toBe(getContent("marketing/home").meta.title);
  });
});

describe("hero field focus", () => {
  const css = readFileSync("components/marketing/home/HomeHero.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const rule = (selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`(^|\\n)${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[2] ?? "";
  };
  const ring = /outline: var\(--focus-ring-width\) solid var\(--color-focus-ring\);/;

  it("the paste box is rounded like a field and rings on any focus, click or keyboard", () => {
    expect(rule(".paste")).toMatch(/border-radius: var\(--radius-md\);/);
    expect(rule(".paste")).toMatch(/padding: var\(--space-8\);/);
    expect(rule(".paste:focus")).toMatch(ring);
  });

  it("the link field rings round its rounded box, never a square ring on the input", () => {
    expect(rule(".linkField")).toMatch(/border-radius: var\(--radius-md\);/);
    expect(rule(".linkField:focus-within")).toMatch(ring);
    expect(rule(".linkInput:focus,\n.linkInput:focus-visible")).toMatch(/outline: none;/);
  });
});

describe("hero heading on load", () => {
  const css = readFileSync("components/marketing/home/HomeHero.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const start = css.indexOf("@media (prefers-reduced-motion: no-preference) {");
  const motion = css.slice(start, css.indexOf("\n}", start) + 2);
  const still = css.replace(motion, "");
  const body = (source: string, selector: string) =>
    new RegExp(`\\n\\s*\\${selector} \\{([^}]*)\\}`).exec(source)?.[1] ?? "";

  it("splits the title into words, with the marked phrase last", () => {
    expect(text.titleMarked).toBe("holding your CV back.");
    expect(heroTitleWords(text.title, text.titleMarked)).toEqual({
      before: ["Find", "out", "exactly", "what's"],
      phrase: ["holding", "your", "CV", "back."],
    });
  });

  it("the words go in order, then the lead, the toggle and the upload box", () => {
    const markup = html("general");
    const words = [...markup.matchAll(/class="[^"]*word[^"]*" style="--order:(\d+)"/g)];
    expect(words.map((match) => Number(match[1]))).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    const rest = [...markup.matchAll(/class="[^"]*follow[^"]*" style="--order:(\d+)"/g)];
    expect(rest.map((match) => Number(match[1]))).toEqual([8, 9, 10]);
  });

  it("paints a peach marker stroke behind the phrase, whole on each line if it wraps", () => {
    const stroke = body(still, ".marked");
    expect(stroke).toMatch(/--ink: var\(--color-tertiary-container\);/);
    expect(stroke).toMatch(/\n\s*box-decoration-break: clone;/);
    // Past the text at each end without moving it.
    expect(stroke).toMatch(/margin-inline: calc\(var\(--space-hero-marker\) \* -1\);/);
    expect(stroke).toMatch(/padding-inline: var\(--space-hero-marker\);/);
    expect(css).not.toMatch(/italic|dashed|underline dashed|--color-tertiary\)/);
    // Painted at rest (the cover has no width); it starts covered, once the last word settles.
    expect(stroke).toMatch(/background-size:\s*0 var\(--size-hero-marker\),/);
    expect(css).toMatch(
      /@keyframes marker-paint \{\s*from \{\s*background-size:\s*100% var\(--size-hero-marker\),/,
    );
    expect(body(motion, ".marked")).toMatch(
      /animation-delay: calc\(var\(--order\) \* var\(--duration-hero-stagger\) \+ var\(--duration-medium\)\);/,
    );
  });

  it("is finished without motion, and takes its values from the tokens", () => {
    expect(start).toBeGreaterThan(0);
    for (const selector of [".word", ".marked", ".follow"]) {
      expect(body(still, selector)).not.toMatch(/opacity|transform:|animation/);
      expect(body(motion, selector)).toMatch(/animation: [^;]* backwards;/);
      expect(body(motion, selector)).not.toMatch(/infinite/);
    }
    const tokens = readFileSync("styles/tokens.css", "utf8");
    expect(tokens).toMatch(/--motion-hero-rise: +0\.375rem;/);
    expect(tokens).toMatch(/--duration-hero-stagger: +60ms;/);
    expect(tokens).toMatch(/--duration-hero-marker: +700ms;/);
    expect(tokens).toMatch(/--size-hero-marker: +0\.51em;/);
    expect(tokens).toMatch(/--space-hero-marker: +0\.15em;/);
    expect(tokens).toMatch(/--radius-hero-marker: +0\.25rem;/);
  });

  it("keeps the heading on one line from 768 up, sized to be no wider than the box", () => {
    expect(css).toMatch(/@media \(width >= 48rem\) \{\s*\.title \{\s*white-space: nowrap;/);
    expect(body(still, ".title")).toMatch(/font: var\(--font-display-large\);/);
    expect(body(still, ".title")).toMatch(/font-size: var\(--font-hero-title-size\);/);
    expect(body(still, ".title")).not.toMatch(/max-width|nowrap/);
    expect(readFileSync("styles/tokens.css", "utf8")).toMatch(
      /--font-hero-title-size: +min\(var\(--font-display-large-size\), 2rem\);/,
    );
  });

  it("is an 880 block with a 640 box, about 200 tall from 768 up", () => {
    const tokens = readFileSync("styles/tokens.css", "utf8");
    expect(body("\n" + css, ".hero")).toMatch(
      /max-width: calc\(var\(--layout-max-width-hero\) \+ var\(--space-page-gutter\) \* 2\);/,
    );
    expect(tokens).toMatch(/--layout-max-width-hero: +55rem;/);
    expect(body(still, ".composer")).toMatch(/max-width: var\(--layout-max-width-form\);/);
    expect(tokens).toMatch(/--layout-max-width-form: +40rem;/);
    expect(css).toMatch(
      /@media \(width >= 48rem\) \{\s*\.dropZone \{\s*min-height: var\(--size-hero-upload\);/,
    );
    expect(tokens).toMatch(/--size-hero-upload: +12\.5rem;/);
  });

  it("both composers are one white box: General lightly dashed, Job-specific a solid hairline", () => {
    const card = body(still, ".card");
    expect(card).toMatch(/border-radius: var\(--radius-md\);/);
    expect(card).toMatch(/background: var\(--color-surface-container-lowest\);/);
    expect(css).not.toMatch(/box-shadow/);
    const dashes = body(still, ".dashes");
    expect(dashes).toMatch(/stroke: var\(--color-border-input\);/);
    expect(dashes).toMatch(/stroke-width: var\(--border-width\);/);
    expect(dashes).toMatch(
      /stroke-dasharray: var\(--size-hero-upload-dash\) var\(--space-hero-upload-dash\);/,
    );
    expect(body(still, ".jobCard")).toMatch(
      /border: var\(--border-width\) solid var\(--color-border-card\);/,
    );
    expect(html("general")).toMatch(/<svg aria-hidden="true" class="[^"]*dashes/);
    expect(html("jobSpecific")).not.toMatch(/dashes/);
    expect(html("general")).toMatch(/class="[^"]*card[^"]*dropZone[^"]*" data-dragging="false"/);
    expect(html("jobSpecific")).toMatch(/class="[^"]*card[^"]*jobCard[^"]*" data-dragging="false"/);
  });

  it("a file dragged over either box turns its outline navy with a light tint", () => {
    const dragging = /\.card\[data-dragging="true"\] \{([^}]*)\}/.exec(still)?.[1] ?? "";
    expect(dragging).toMatch(/border-color: var\(--color-primary\);/);
    expect(dragging).toMatch(/background: var\(--color-primary-soft\);/);
    expect(still).toMatch(
      /\.card\[data-dragging="true"\] \.dashes \{\s*stroke: var\(--color-primary\);/,
    );
    // The hairline's own rule must not win over the navy one.
    expect(still).not.toMatch(/\.card\.jobCard/);
  });
});

describe("hero General / Job-specific switch", () => {
  const css = readFileSync("components/marketing/home/HomeHero.module.css", "utf8")
    .replace(/\r\n/g, "\n")
    .replace(/\/\*[\s\S]*?\*\//g, "");
  const tokens = readFileSync("styles/tokens.css", "utf8");
  const rule = (selector: string) => {
    const at = css.indexOf(`\n${selector} {`);
    return at < 0 ? "" : css.slice(at, css.indexOf("\n}", at));
  };

  it("peeks once: out, back, done; a cancel ends it for good", () => {
    expect(peekReducer("waiting", "start")).toBe("out");
    expect(peekReducer("out", "arrived")).toBe("back");
    expect(peekReducer("back", "arrived")).toBe("done");
    for (const peek of ["waiting", "out", "back", "done"] as const) {
      expect(peekReducer(peek, "cancel")).toBe("done");
    }
    expect(peekReducer("done", "start")).toBe("done");
    // A slide after a click is not a peek.
    expect(peekReducer("done", "arrived")).toBe("done");
    expect(peekReducer("waiting", "arrived")).toBe("waiting");
  });

  it("starts at rest, never peeks from Job-specific, and stays a tab list", () => {
    expect(html("general")).toMatch(
      /role="tablist" aria-label="[^"]+" data-mode="general" data-peek="waiting"/,
    );
    expect(html("jobSpecific")).toMatch(/data-mode="jobSpecific" data-peek="done"/);
    expect(html("general")).toMatch(/role="tab"[^>]*aria-selected="true"[^>]*tabindex="0"/);
    expect(html("general")).toMatch(/role="tab"[^>]*aria-selected="false"[^>]*tabindex="-1"/);
  });

  it("is 256 by 36 from 768 up, and 320 by 40 on phones with a 44 tap area", () => {
    expect(tokens).toMatch(/--size-hero-toggle-width: +16rem;/);
    expect(tokens).toMatch(/--size-hero-toggle: +2\.25rem;/);
    expect(tokens).toMatch(/--size-hero-toggle-width-phone: +20rem;/);
    expect(tokens).toMatch(/--size-hero-toggle-phone: +2\.5rem;/);
    expect(css).toMatch(
      /@media \(width >= 48rem\) \{\s*\.modes \{\s*--height: var\(--size-hero-toggle\);\s*width: var\(--size-hero-toggle-width\);/,
    );
    expect(css).toMatch(/\.mode::after \{[^}]*var\(--size-touch-target\)/);
  });

  it("keeps its colours, slides in 200ms, and peeks only when motion is welcome", () => {
    expect(rule(".modes")).toMatch(/solid var\(--color-border-input\);/);
    expect(rule(".modes::before")).toMatch(/background: var\(--color-primary-container\);/);
    expect(rule(".modes::before")).toMatch(/transition: transform var\(--duration-hero-slide\)/);
    expect(rule('.mode[aria-selected="true"]')).toMatch(/var\(--color-on-primary-container\);/);
    expect(tokens).toMatch(/--duration-hero-slide: +200ms;/);
    expect(tokens).toMatch(/--duration-hero-peek: +900ms;/);
    // Reduced motion: globals.css takes every transition to 0ms, and the peek does not exist.
    const outside = css.replace(
      /\n@media \(prefers-reduced-motion: no-preference\) \{[\s\S]*?\n\}/g,
      "",
    );
    expect(css).toMatch(/data-peek="out"/);
    expect(outside).not.toMatch(/data-peek/);
  });

  it("draws keyboard focus round the tab, with nothing to cut it down to a line", () => {
    expect(rule(".modes")).not.toMatch(/overflow/);
    expect(rule(".mode")).toMatch(/border-radius: var\(--radius-sm\);/);
    expect(rule(".mode:focus-visible")).toMatch(
      /outline-offset: calc\(var\(--focus-ring-width\) \* -1\);/,
    );
  });
});

describe("hero on phones (below 768)", () => {
  const strip = (file: string) =>
    readFileSync(file, "utf8")
      .replace(/\r\n/g, "\n")
      .replace(/\/\*[\s\S]*?\*\//g, "");
  const hero = strip("components/marketing/home/HomeHero.module.css");
  const demo = strip("components/marketing/home/HomeDemo.module.css");
  const phones = (css: string) => {
    const start = css.indexOf("@media (width < 48rem) {");
    return start < 0 ? "" : css.slice(start, css.indexOf("\n}", start) + 2);
  };
  const ruleIn = (css: string, selector: string) => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return new RegExp(`\\n\\s*${escaped}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
  };

  it("balances the lead on phones; desktop keeps the natural 32rem wrap", () => {
    expect(ruleIn(phones(hero), ".line")).toMatch(/text-wrap: balance;/);
    const desktop = ruleIn(hero.replace(phones(hero), ""), ".line");
    expect(desktop).toMatch(/max-width: var\(--layout-max-width-hero-lead\);/);
    expect(desktop).toMatch(/text-wrap: wrap;/);
  });

  it("puts the sentence and the link on their own centred lines; the link never splits", () => {
    expect(ruleIn(phones(hero), ".reassurance")).toMatch(/flex-direction: column;/);
    expect(ruleIn(phones(hero), ".reassurance")).toMatch(/align-items: center;/);
    expect(ruleIn(phones(hero), ".privacy")).toMatch(/white-space: nowrap;/);
    expect(ruleIn(phones(hero), ".privacy")).toMatch(/margin-left: 0;/);
  });

  it("halves the space down to the demo: 16 under the hero, 24 above the demo (was 32 and 48)", () => {
    expect(ruleIn(hero, ".hero")).toMatch(/padding: var\(--space-32\) var\(--space-page-gutter\);/);
    expect(ruleIn(demo, ".section")).toMatch(
      /padding: var\(--space-48\) var\(--space-page-gutter\);/,
    );
    expect(ruleIn(phones(hero), ".hero")).toMatch(/padding-bottom: var\(--space-16\);/);
    expect(ruleIn(phones(demo), ".section")).toMatch(/padding-top: var\(--space-24\);/);
  });

  it("uses tokens only", () => {
    expect(phones(hero) + phones(demo)).not.toMatch(/\d+px|#[0-9a-f]{3,6}\b/i);
  });
});
