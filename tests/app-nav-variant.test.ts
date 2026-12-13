import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppTopBar } from "../components/app/AppTopBar";
import styles from "../components/app/AppTopBar.module.css";

const ROOT = join(__dirname, "..");
const source = (...parts: string[]) => readFileSync(join(ROOT, ...parts), "utf8");

/** The rule block for one selector, from the first match in the file. */
function rule(css: string, selector: string): string {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThan(-1);
  return css.slice(start, css.indexOf("}", start));
}

describe("App nav looks (app-nav dev notes, 13 Dec)", () => {
  it("keeps the white bar as the default and adds the plain look only when asked", () => {
    const plainClass = styles.plain;
    const byDefault = renderToStaticMarkup(createElement(AppTopBar, { viewer: { kind: "guest" } }));
    expect(byDefault).toContain('data-look="default"');
    expect(byDefault).not.toContain(plainClass);

    const plain = renderToStaticMarkup(
      createElement(AppTopBar, { viewer: { kind: "guest" }, variant: "plain" }),
    );
    expect(plain).toContain('data-look="plain"');
    expect(plain).toContain(plainClass);
    // The same contents in both looks.
    expect(plain.replace(/ data-look="plain"/, "").replace(` ${plainClass}`, "")).toBe(
      byDefault.replace(/ data-look="default"/, ""),
    );
  });

  it("draws the plain look with no fill and a bottom hairline from the tokens", () => {
    const css = source("components", "app", "AppTopBar.module.css");
    const plain = rule(css, ".plain");
    expect(plain).toContain("background: transparent;");
    expect(plain).toMatch(
      /box-shadow: inset 0 calc\(var\(--border-width\) \* -1\) 0 var\(--color-border-card\);/,
    );
    expect(plain).not.toMatch(/#|\d+px/);
    // The default bar is still white.
    expect(rule(css, ".topBar")).toContain("background: var(--color-surface-container-lowest);");
  });

  it("gives the stand-alone screens the plain look", () => {
    for (const file of [
      ["components", "dashboard", "DashboardScreen.tsx"],
      ["components", "history", "HistoryScreen.tsx"],
      ["components", "profile", "ProfileScreen.tsx"],
    ]) {
      expect(source(...file)).toMatch(/<AppTopBar\s+variant="plain"/);
    }
    const processing = source("components", "scan", "ScanProcessing.tsx");
    expect(processing).not.toMatch(/<ViewerTopBar \/>|<AppTopBar viewer=\{undefined\} \/>/);
    const upload = source("components", "scan", "UploadFlow.tsx");
    expect(upload).toContain('const topBar = <AppTopBar viewer={viewer} variant="plain" />;');
  });

  it("leaves the results screens, the historical review and the sign up wall on the white bar", () => {
    expect(source("components", "results", "ResultsTopBar.tsx")).not.toContain("plain");
    expect(source("components", "history", "HistoricalReviewScreen.tsx")).not.toContain("plain");
    const results = source("components", "results", "ResultsScreen.tsx");
    // B2 Details failed keeps the white bar.
    expect(results).toMatch(/<ViewerTopBar \/>\s+<DetailsFailed/);
    // A3 is being redesigned: its bar is untouched.
    const upload = source("components", "scan", "UploadFlow.tsx");
    expect(upload).toMatch(/<AppTopBar viewer=\{viewer\} \/>\s+<SignupWall/);
  });
});
