import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { getContent } from "../lib/content";

// Gradea is a CV optimization system (grade, fix, tailor, track), not only a CV grader (G8
// notes). The lines that say what the whole product does cover fixing and tailoring, and no
// marketing text calls it a grader. The General Analysis page is about scoring only, so its
// line and description keep their original wording.

const home = getContent("marketing/home");
const general = getContent("marketing/general-analysis");
const comingSoon = getContent("marketing/coming-soon");
// Colons, semicolons and the en and em dash, written as character codes so no dash is in the file.
const NOT_IN_COPY = new RegExp(`[:;${String.fromCharCode(0x2013, 0x2014)}]`);

describe("marketing wording: what Gradea is", () => {
  it("the homepage and coming soon descriptions name the CV optimization system", () => {
    for (const description of [home.meta.description, comingSoon.meta.description]) {
      expect(description).toMatch(/^Gradea is a CV optimization system\. /);
      expect(description).toMatch(/fix/);
      expect(description).toMatch(/tailor it to a job/);
    }
  });

  it("the product's lines go past the score to fixing and tailoring; General keeps its own", () => {
    expect(home.hero.line).toBe(
      "Upload your CV and get a score out of 100 in about a minute, then fix the exact lines and tailor it to a job.",
    );
    expect(comingSoon.hero.subline).toBe(
      "Gradea grades your CV, shows the exact lines to fix, and helps you fix them and tailor it to a job.",
    );
    expect(general.hero.line).toBe(
      "Upload your CV and get four scores, with the exact lines to fix.",
    );
    expect(general.meta.description).toBe(
      "Score your CV or resume on its own. Get a grade, four scores and the exact lines to fix. No job description needed. Free to start.",
    );
  });

  it("the changed copy is full sentences, with no colons, semicolons or dashes", () => {
    const copy = [
      home.meta.description,
      home.hero.line,
      comingSoon.meta.description,
      comingSoon.hero.subline,
    ];
    for (const line of copy) {
      expect(line).not.toMatch(NOT_IN_COPY);
      expect(line).toMatch(/\.$/);
    }
  });

  it("no marketing content calls Gradea a grader, a grading tool or a CV checker", () => {
    const files = readdirSync("content/marketing").map((file) =>
      readFileSync(`content/marketing/${file}`, "utf8"),
    );
    expect(files.filter((text) => /grader|grading tool|cv checker/i.test(text))).toEqual([]);
  });
});
