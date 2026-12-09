import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// A3 Signup wall on phones: a long file name with no spaces (my_cv_final_version.pdf) made the
// wall's column grow past the screen, so the page moved sideways. Rendering cannot measure
// widths, so this reads the rules that stop it.

const css = readFileSync(join(process.cwd(), "components/scan/upload.module.css"), "utf8");

/** Every declaration block for a selector, in file order (media queries included). */
function blocks(selector: string): string[] {
  const pattern = new RegExp(`^\\s*\\${selector}\\s*\\{([^}]*)\\}`, "gm");
  return [...css.matchAll(pattern)].map((match) => match[1] ?? "");
}

describe("the signup wall on a phone", () => {
  it("never lets a column grow past the screen to fit a long word", () => {
    const columns = blocks(".wall").flatMap(
      (block) => block.match(/grid-template-columns:[^;]*;/g) ?? [],
    );
    expect(columns.length).toBeGreaterThan(0);
    for (const rule of columns) {
      // Each track is minmax(0, 1fr); a bare 1fr keeps its content's minimum width.
      expect(rule).toContain("minmax(0, 1fr)");
      expect(rule.replaceAll("minmax(0, 1fr)", "")).not.toContain("1fr");
    }
  });

  it("breaks a file name that has no spaces", () => {
    expect(blocks(".uploadedFile").join("")).toMatch(/overflow-wrap:\s*anywhere/);
  });
});
