import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { HomeHero, nextTab, type HeroMode } from "../components/marketing/home/HomeHero";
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
    expect(general).toContain(`>${text.title}<`);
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
  const css = readFileSync("components/marketing/home/HomeHero.module.css", "utf8").replace(
    /\/\*[\s\S]*?\*\//g,
    "",
  );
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
