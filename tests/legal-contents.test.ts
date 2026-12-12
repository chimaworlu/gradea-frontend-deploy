import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalContents } from "../components/marketing/legal/LegalContents";
import { getContent } from "../lib/content";

// The contents list on Privacy (G5) and Terms (G6). Below the desktop breakpoint it folds into one
// slim disclosure button that names the section being read; from 1024 the list shows as before.

const terms = getContent("marketing/terms");
const html = renderToStaticMarkup(
  createElement(LegalContents, { label: terms.contentsLabel, sections: terms.sections }),
);
const code = readFileSync("components/marketing/legal/LegalContents.tsx", "utf8");
const css = readFileSync("components/marketing/legal/Legal.module.css", "utf8");

/** The CSS inside one media block, up to the next top-level block. */
function block(query: string): string {
  const start = css.indexOf(`@media ${query} {`);
  expect(start).toBeGreaterThanOrEqual(0);
  const next = css.indexOf("\n@media", start + 1);
  return css.slice(start, next === -1 ? undefined : next);
}

describe("Legal contents on phones: one disclosure button", () => {
  it("is a closed button that controls the list, labelled with the section being read", () => {
    const button = html.match(/<button[^>]*>.*?<\/button>/)?.[0] ?? "";
    expect(button).toContain('type="button"');
    expect(button).toContain('aria-expanded="false"');
    const controls = button.match(/aria-controls="([^"]+)"/)?.[1];
    expect(controls).toBeTruthy();
    expect(html).toContain(`id="${controls}"`);
    expect(html).toMatch(new RegExp(`id="${controls}"[^>]*data-open="false"`));
    expect(
      button
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    ).toBe("On this page Using Gradea");
    // No colon in the visible text: the two parts are separate spans.
    expect(button.replace(/<[^>]+>/g, "")).not.toContain(":");
  });

  it("keeps every section as a plain link inside the list, the first one active", () => {
    const links = [...html.matchAll(/<a href="#([^"]+)"[^>]*>([^<]+)<\/a>/g)];
    expect(links.map((link) => link[1])).toEqual(terms.sections.map((section) => section.id));
    expect(html.match(/aria-current="location"/g)).toHaveLength(1);
  });

  it("closes on a picked section, Escape (focus back on the button), a tap outside or focus leaving", () => {
    expect(code).toMatch(/event\.preventDefault\(\);\s*setOpen\(false\);\s*if \(!goToSection/);
    expect(code).toMatch(
      /event\.key !== "Escape"[\s\S]*setOpen\(false\);\s*button\.current\?\.focus\(\);/,
    );
    expect(code).toMatch(/"pointerdown", onPointer/);
    expect(code).toContain("root.current?.contains(event.target)");
    expect(code).toMatch(/onBlur=[\s\S]*event\.currentTarget\.contains\(next\)\) setOpen\(false\)/);
    expect(code).toContain("goToSection(window, id, reduced)");
  });

  it("phone styles: 44 to tap, stays under the nav, grows open with no fade or bounce, still with reduced motion", () => {
    const phone = block("(width < 64rem)");
    expect(phone).toMatch(/\.toggle \{[^}]*min-height: var\(--size-touch-target\);/);
    expect(phone).toMatch(
      /\.contents \{[^}]*position: sticky;[^}]*top: var\(--layout-nav-height\);/,
    );
    expect(phone).toMatch(/\.panel \{[^}]*grid-template-rows: 0fr;[^}]*visibility: hidden;/);
    expect(phone).toMatch(
      /\.panel\[data-open="true"\] \{[^}]*grid-template-rows: 1fr;[^}]*visibility: visible;/,
    );
    expect(phone).toMatch(/\.sections \.section \{[^}]*scroll-margin-top:/);
    expect(css).not.toMatch(/opacity|@keyframes|animation|cubic-bezier/);
    expect(block("(width < 64rem) and (prefers-reduced-motion: reduce)")).toMatch(
      /transition: none;/,
    );
  });

  it("desktop keeps the list beside the sections and hides the button", () => {
    const desktop = block("(width >= 64rem)");
    expect(desktop).toMatch(/\.contents \{[^}]*position: sticky;/);
    expect(desktop).toMatch(/\.toggle \{\s*display: none;/);
    expect(desktop).toMatch(/\.panel \{\s*display: contents;/);
  });
});
