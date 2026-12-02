import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AccountMenu } from "../components/app/AppTopBar";
import topBarStyles from "../components/app/AppTopBar.module.css";
import { FairUseBanner } from "../components/results/FairUsePause";
import pauseStyles from "../components/results/fair-use.module.css";
import { getContent } from "../lib/content";

const ROOT = join(__dirname, "..");
const css = (...parts: string[]) =>
  readFileSync(join(ROOT, ...parts), "utf8").replace(/\r\n/g, "\n");
const PHONE = "@media (width < 640px) {";

/** The rules inside the first phone media block of a style file. */
function phoneBlock(source: string): string {
  const start = source.indexOf(PHONE);
  expect(start, "phone block").toBeGreaterThan(-1);
  const end = source.indexOf("\n}\n", start);
  return source.slice(start, end);
}

describe("phones: the PRO chip moves into the avatar menu", () => {
  it("PRO on results: the menu shows a PRO tag next to the email", () => {
    const html = renderToStaticMarkup(
      createElement(AccountMenu, {
        email: "someone@example.test",
        initiallyOpen: true,
        proTag: true,
      }),
    );
    expect(html).toContain(`class="${topBarStyles.menuHeader}"`);
    expect(html).toMatch(
      new RegExp(`someone@example\\.test</span><span class="${topBarStyles.proTag}">PRO</span>`),
    );
    expect(getContent("shared/account-menu").proTag).toBe("PRO");
  });

  it("everyone else: no tag", () => {
    const html = renderToStaticMarkup(
      createElement(AccountMenu, { email: "someone@example.test", initiallyOpen: true }),
    );
    expect(html).not.toContain(topBarStyles.proTag);
    expect(html).not.toContain(">PRO<");
  });

  it("the chip is hidden on phones only, and the tag shows on phones only", () => {
    expect(phoneBlock(css("components", "results", "rescore.module.css"))).toMatch(
      /\.proChip \{\s*display: none;\s*\}/,
    );
    const bar = css("components", "app", "AppTopBar.module.css");
    // Off by default (desktop keeps the chip in the top bar), on in the phone block.
    expect(bar).toMatch(/\.proTag \{\s*display: none;/);
    expect(phoneBlock(bar)).toMatch(/\.proTag \{\s*display: inline-flex;\s*\}/);
  });
});

describe("phones: the fair-use banner is one step smaller", () => {
  it("renders with the class the phone rules size, and the words wrap inside it", () => {
    const html = renderToStaticMarkup(
      createElement(FairUseBanner, { until: "2026-12-03T14:00:00.000Z", timeZone: "Africa/Lagos" }),
    );
    expect(html).toContain(`class="${pauseStyles.banner} ${pauseStyles.spaced}" role="status"`);
    expect(html).toContain(`<div class="${pauseStyles.text}">`);
    const source = css("components", "results", "fair-use.module.css");
    expect(source).toMatch(/\.text \{\s*min-width: 0;\s*overflow-wrap: anywhere;\s*\}/);
    const phone = phoneBlock(source);
    // Title stays 14 (label-large); the body steps down to 12 (label-small); icon level with the title.
    expect(phone).toMatch(/\.body \{\s*font: var\(--font-label-small\);/);
    expect(phone).not.toMatch(/\.title \{/);
    expect(phone).toMatch(/\.icon \{[^}]*height: var\(--font-label-large-line-height\);/);
    expect(phone).toMatch(/\.banner \{[^}]*align-items: flex-start;/);
  });
});

describe("phones: space between the banner and the score ring", () => {
  it("the banner carries the phone spacing class, which gives the ring 24 above it", () => {
    const html = renderToStaticMarkup(
      createElement(FairUseBanner, { until: "2026-12-03T14:00:00.000Z", timeZone: "Africa/Lagos" }),
    );
    expect(html).toContain(`class="${pauseStyles.banner} ${pauseStyles.spaced}" role="status"`);
    expect(phoneBlock(css("components", "results", "fair-use.module.css"))).toMatch(
      /\.spaced \{\s*margin-bottom: var\(--space-24\);\s*\}/,
    );
    // Desktop has no such rule: the class does nothing there.
    const outside = css("components", "results", "fair-use.module.css").split(PHONE)[0];
    expect(outside).not.toContain(".spaced");
  });
});
