import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { HomeHowItWorks } from "../components/marketing/home/HomeHowItWorks";
import { HomeTrust, TrustCards } from "../components/marketing/home/HomeTrust";
import {
  HOME_TRUST_CARD_MS,
  HOME_TRUST_CARD_STAGGER_MS,
  HOME_TRUST_PILL_MS,
  MARKETING_TYPING_MS_PER_CHARACTER,
} from "../lib/config";
import { getContent } from "../lib/content";
import {
  TRUST_FINISHED,
  TRUST_WAITING,
  TYPED_LENGTH,
  trustReducer,
  trustSchedule,
  type TrustAction,
  type TrustState,
  type TrustStep,
} from "../lib/marketing/trust";

// G1 Trust section and How it works (Build Plan Phase 9, G1 notes "Trust section" and "How it
// works"): the wording, the order the Trust section plays in, the finished state for reduced
// motion and no JavaScript, and the phone and desktop layouts.

const home = getContent("marketing/home");
const run = (...actions: TrustAction[]) => actions.reduce(trustReducer, TRUST_WAITING);
const cssOf = (file: string) => readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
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

describe("wording", () => {
  it("the Trust section says what the notes say", () => {
    const trust = home.trust;
    expect(trust.title).toBe("Honest feedback. Real fixes. Nothing made up.");
    expect(trust.note).toBe("We don't keep your original file.");
    expect(trust.cards.map((card) => [card.title, card.line])).toEqual([
      ["Honest feedback", "A real score, with reasons."],
      ["Real fixes", "Weak lines rewritten for you."],
      ["Nothing made up", "Only what is in your CV."],
    ]);
    expect(trust.cards.map((card) => card.pills.map((pill) => pill.text))).toEqual([
      ["Contact details", "Tables", "Score 74 of 100"],
      ["Helped with events", "Ran 6 events for 300 guests"],
      ["From your CV", "Invented job title"],
    ]);
  });

  it("only the weak line and the invented title are struck; only the rewrite types", () => {
    const pills = home.trust.cards.flatMap((card) => card.pills);
    expect(pills.filter((pill) => pill.struck).map((pill) => pill.text)).toEqual([
      "Helped with events",
      "Invented job title",
    ]);
    expect(pills.filter((pill) => pill.typed).map((pill) => pill.text)).toEqual([
      "Ran 6 events for 300 guests",
    ]);
    // Amber only for flagged, green only for strong (design-system-rules section 2).
    for (const pill of pills) {
      if (pill.struck) expect(pill.tone).toBe("flagged");
      if (pill.typed) expect(pill.tone).toBe("strong");
    }
  });

  it("How it works has the four steps from the notes", () => {
    expect(home.howItWorks.title).toBe("How it works");
    expect(home.howItWorks.line).toBe("From upload to a better CV in a few minutes.");
    expect(home.howItWorks.steps).toEqual([
      { title: "Upload", line: "PDF or DOCX." },
      { title: "Get scored", line: "A grade out of 100." },
      { title: "See the flags", line: "Weak lines, by category." },
      { title: "Fix and download", line: "Approve fixes, then save." },
    ]);
  });
});

describe("Trust play order", () => {
  const steps = trustSchedule();
  const of = (kind: TrustStep["kind"]) => steps.filter((step) => step.kind === kind);
  const pillAt = (key: string) =>
    steps.find((step) => step.kind === "pill" && step.pill === key)?.at ?? Number.NaN;
  const strikeAt = (key: string) =>
    steps.find((step) => step.kind === "strike" && step.pill === key)?.at ?? Number.NaN;

  it("the three cards fade and slide up in order, 150ms apart", () => {
    expect(of("card").map((step) => [step.kind === "card" ? step.card : "", step.at])).toEqual([
      ["honest", 0],
      ["fixes", HOME_TRUST_CARD_STAGGER_MS],
      ["madeUp", HOME_TRUST_CARD_STAGGER_MS * 2],
    ]);
    expect(HOME_TRUST_CARD_STAGGER_MS).toBe(150);
  });

  it("the pills in each card come one after another, once their card is in", () => {
    home.trust.cards.forEach((card, cardIndex) => {
      const times = card.pills.map((_, index) => pillAt(`${card.key}-${index}`));
      expect(times[0]).toBe(cardIndex * HOME_TRUST_CARD_STAGGER_MS + HOME_TRUST_CARD_MS);
      times.slice(1).forEach((time, index) => expect(time).toBeGreaterThan(times[index] ?? 0));
    });
  });

  it("Real fixes: the weak line appears, is struck, then the rewrite comes in and types", () => {
    const strike = strikeAt("fixes-0");
    expect(strike).toBeGreaterThan(pillAt("fixes-0") + HOME_TRUST_PILL_MS);
    expect(pillAt("fixes-1")).toBeGreaterThan(strike);
    const typing = steps.filter((step) => step.kind === "type");
    expect(typing).toHaveLength(TYPED_LENGTH);
    expect(typing.map((step) => (step.kind === "type" ? step.characters : 0))).toEqual(
      Array.from({ length: TYPED_LENGTH }, (_, index) => index + 1),
    );
    // About 30ms a character, from when the pill is in (G1 notes, "Typing text rule").
    const [first, second] = typing;
    expect(first?.at).toBe(
      pillAt("fixes-1") + HOME_TRUST_PILL_MS + MARKETING_TYPING_MS_PER_CHARACTER,
    );
    expect((second?.at ?? 0) - (first?.at ?? 0)).toBe(MARKETING_TYPING_MS_PER_CHARACTER);
  });

  it("Nothing made up: From your CV, then the invented title, struck last", () => {
    expect(pillAt("madeUp-1")).toBeGreaterThan(pillAt("madeUp-0"));
    expect(strikeAt("madeUp-1")).toBeGreaterThan(pillAt("madeUp-1") + HOME_TRUST_PILL_MS);
    const cardSteps = steps.filter((step) => "card" in step && step.card === "madeUp");
    expect(cardSteps.at(-1)).toMatchObject({ kind: "strike", pill: "madeUp-1" });
  });

  it("finishes once, after every other move", () => {
    expect(of("finish")).toHaveLength(1);
    expect(steps.at(-1)?.kind).toBe("finish");
    for (const step of steps) expect(step.at).toBeLessThanOrEqual(steps.at(-1)?.at ?? 0);
  });
});

describe("Trust state", () => {
  it("waits drawn finished, so reduced motion and no JavaScript show the end", () => {
    expect(TRUST_WAITING.struck).toEqual(TRUST_FINISHED.struck);
    expect(TRUST_WAITING.typed).toBe(TYPED_LENGTH);
  });

  it("starting clears the strikes and the rewrite; it plays once", () => {
    const playing = run({ type: "start" });
    expect(playing).toEqual({ phase: "playing", struck: [], typed: 0 });
    const done = run({ type: "start" }, { type: "finish" }, { type: "start" });
    expect(done).toEqual(TRUST_FINISHED);
  });

  it("strikes and types only while playing, and finish draws the end", () => {
    const mid = run(
      { type: "start" },
      { type: "strike", pill: "fixes-0" },
      { type: "type", characters: 5 },
    );
    expect(mid.struck).toEqual(["fixes-0"]);
    expect(mid.typed).toBe(5);
    expect(run({ type: "type", characters: 2 }).typed).toBe(TYPED_LENGTH);
    expect(trustReducer(mid, { type: "finish" })).toEqual(TRUST_FINISHED);
  });
});

describe("Trust markup", () => {
  const html = renderToStaticMarkup(createElement(HomeTrust));
  const draw = (state: TrustState) => renderToStaticMarkup(createElement(TrustCards, { state }));

  it("the server draws it finished: both lines struck, the rewrite typed in full", () => {
    expect(html.match(/data-struck="true"/g)).toHaveLength(2);
    expect(html).not.toMatch(/data-struck="false"/);
    expect(html).toContain("Ran 6 events for 300 guests</span>");
    expect(html).toContain(home.trust.note.replace(/'/g, "&#x27;"));
  });

  it("every card and pill can be revealed by the no-JavaScript style", () => {
    expect(html.match(/data-trust-card="/g)).toHaveLength(3);
    expect(html.match(/data-trust-pill="/g)).toHaveLength(7);
    const revealed = html.match(/data-reveal="waiting"/g) ?? [];
    expect(revealed).toHaveLength(10);
  });

  it("screen readers get one short sentence per card; the pills are hidden from them", () => {
    expect(html.match(/<div class="[^"]*" aria-hidden="true">/g)).toHaveLength(3);
    for (const card of home.trust.cards)
      expect(html).toContain(card.summary.replace(/"/g, "&quot;"));
    expect(html.match(/<h3/g)).toHaveLength(3);
    expect(html.match(/<h2/g)).toHaveLength(1);
  });

  it("mid-play: one line struck, the rewrite part typed with a caret", () => {
    const mid = draw(
      run({ type: "start" }, { type: "strike", pill: "fixes-0" }, { type: "type", characters: 5 }),
    );
    expect(mid.match(/data-struck="true"/g)).toHaveLength(1);
    expect(mid.match(/data-struck="false"/g)).toHaveLength(1);
    expect(mid).toMatch(/>Ran 6<span class="[^"]*caret/);
    expect(draw(TRUST_FINISHED)).not.toMatch(/caret/);
    expect(draw(TRUST_FINISHED)).not.toMatch(/data-reveal="waiting"/);
  });
});

describe("Trust styles", () => {
  const css = cssOf("components/marketing/home/HomeTrust.module.css");

  it("white cards with no border, the amber tint behind white pills", () => {
    expect(ruleIn(css, ".card")).toMatch(/background: var\(--color-surface-container-lowest\);/);
    expect(ruleIn(css, ".card")).not.toMatch(/border:/);
    expect(ruleIn(css, ".preview")).toMatch(/background: var\(--color-tertiary-container\);/);
    expect(ruleIn(css, ".pill")).toMatch(/background: var\(--color-surface-container-lowest\);/);
  });

  it("green for strong, amber for flagged, never red", () => {
    expect(ruleIn(css, '.pill[data-tone="strong"] .dot')).toMatch(/var\(--color-success\)/);
    expect(ruleIn(css, '.pill[data-tone="flagged"] .dot')).toMatch(/var\(--color-warning\)/);
    expect(css).not.toMatch(/--color-error/);
  });

  it("only hides anything to play it when motion is allowed; fade and slide only", () => {
    const motion = mediaBlock(css, "(prefers-reduced-motion: no-preference)");
    expect(motion).toMatch(/\.card\[data-reveal="waiting"\]/);
    expect(motion).toMatch(/\.pill\[data-reveal="waiting"\]/);
    const outside = css.replace(motion, "");
    expect(outside).not.toMatch(/opacity: 0/);
    expect(css).not.toMatch(/scale|rotate|bounce|elastic/);
  });

  it("uses tokens only: no px, no colour values", () => {
    expect(css).not.toMatch(/\d+px(?!\))/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });
});

describe("How it works", () => {
  const html = renderToStaticMarkup(createElement(HomeHowItWorks));
  const css = cssOf("components/marketing/home/HomeHowItWorks.module.css");

  it("four numbered steps in order, a connector between each pair", () => {
    expect(html.match(/<li/g)).toHaveLength(4);
    expect(html.match(/<h3/g)).toHaveLength(4);
    expect([...html.matchAll(/aria-hidden="true">(\d)<\/span>/g)].map((match) => match[1])).toEqual(
      ["1", "2", "3", "4"],
    );
    expect(
      html.match(/<span class="[^"]*connector[^"]*" aria-hidden="true"><\/span>/g),
    ).toHaveLength(3);
    expect(html.match(/data-reveal="waiting"/g)).toHaveLength(4);
  });

  it("outlined circles over the line; phones stack with the line running down", () => {
    expect(ruleIn(css, ".number")).toMatch(
      /border: var\(--border-width\) solid var\(--color-border-input\);/,
    );
    expect(ruleIn(css, ".number")).toMatch(/background: var\(--color-surface\);/);
    expect(ruleIn(css, ".connector")).toMatch(/width: var\(--border-width\);/);
    const row = mediaBlock(css, "(width >= 640px)");
    expect(row).toMatch(/grid-template-columns: repeat\(4, minmax\(0, 1fr\)\);/);
    expect(ruleIn(row, ".connector")).toMatch(/height: var\(--border-width\);/);
  });

  it("uses tokens only: no px, no colour values", () => {
    expect(css.replace(/@media \(width >= 640px\)/, "")).not.toMatch(/\d+px/);
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b|rgb\(|hsl\(/i);
  });
});
