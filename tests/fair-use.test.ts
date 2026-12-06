import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { AutoFixContext } from "../components/results/AutoFix";
import { FairUseBanner } from "../components/results/FairUsePause";
import { RescorePopup } from "../components/results/RescorePopup";
import { Results } from "../components/results/ResultsScreen";
import { apiRequest } from "../lib/api/client";
import { ScanUploadResponse, type FlaggedLine, type ScanResultResponse } from "../lib/api/shared";
import { getContent } from "../lib/content";
import { autoFixOutcome } from "../lib/scan/autofix";
import { magicWriteOutcome } from "../lib/scan/magic-write";
import {
  pauseActive,
  pauseShown,
  pauseTimeLabel,
  pausedUntil,
  whenPauseEnds,
} from "../lib/scan/pause";

const text = getContent("app/fair-use").banner;
const ROOT = join(__dirname, "..");
// 14:00 UTC is 3:00 pm in Lagos (UTC+1), as in the D2 frame.
const UNTIL = "2026-12-02T14:00:00.000Z";

afterEach(() => {
  vi.useRealTimers();
});

function line(index: number, issue: FlaggedLine["issue"]): FlaggedLine {
  return {
    line_id: `l${index}`,
    section: "experience",
    index,
    index_in_section: index,
    text: `Line ${index}.`,
    issue,
    reason: `Reason ${index}.`,
    autofixable: true,
  };
}

const lines = [line(0, "no_numbers"), line(1, "weak_verb")];
const result: ScanResultResponse = {
  scan_session_id: "scan1",
  status: "done",
  failure: null,
  career_level_used: "mid",
  overall_score: 64,
  categories: [
    { category: "impact_achievements", score: 52, flagged_count: 2, locked: false },
    { category: "brevity_style", score: 80, flagged_count: 0, locked: false },
    { category: "leadership_growth", score: 80, flagged_count: 0, locked: false },
    { category: "ats_formatting", score: 80, flagged_count: 0, locked: false },
  ],
  line_detail: {
    status: "done",
    category: "impact_achievements",
    lines,
    summary: null,
    file_issues: [],
    categories: [{ category: "impact_achievements", lines, file_issues: [], summary: null }],
  },
  cv: [],
  passed_checks: [],
  working_copy: [],
  autofix_trial_used: false,
  retry_after: null,
};

function context(paused: boolean): AutoFixContext {
  return {
    plan: "pro",
    trial: "available",
    changed: new Map(),
    dontKnow: true,
    dontKnowMagicWrite: true,
    changesOpen: false,
    workingCopyCount: 0,
    fixed: new Map(),
    paused,
    added: new Map(),
    magicWriteOpen: false,
    start: () => undefined,
    dismissDontKnow: () => undefined,
    openChanges: () => undefined,
    openMagicWrite: () => undefined,
    magicWriteFromDontKnow: () => undefined,
    openKeyword: () => undefined,
    openGetPro: () => undefined,
  };
}

const markup = (paused: boolean) =>
  renderToStaticMarkup(createElement(Results, { result, autofix: context(paused) })).replaceAll(
    "&#x27;",
    "'",
  );

describe("D2 Fair-use pause banner", () => {
  it("shows the title and the end time in the person's own time, announced to screen readers", () => {
    expect(pauseTimeLabel(UNTIL, "Africa/Lagos")).toBe("3:00 pm");
    const html = renderToStaticMarkup(
      createElement(FairUseBanner, { until: UNTIL, timeZone: "Africa/Lagos" }),
    ).replaceAll("&#x27;", "'");
    expect(html).toContain('role="status"');
    expect(html).toContain(text.title);
    expect(html).toContain("You've done a lot today. You can keep going again after 3:00 pm.");
    // No numbers about the limit, only the time.
    expect(html).not.toMatch(/\d+ (scans|drafts)/);
  });

  it("is for PRO only, and only while the end is in the future", () => {
    expect(pauseShown("pro", UNTIL)).toBe(true);
    expect(pauseShown("free", UNTIL)).toBe(false);
    expect(pauseShown("none", UNTIL)).toBe(false);
    expect(pauseShown("pro", undefined)).toBe(false);
    const now = Date.parse(UNTIL);
    expect(pauseActive(UNTIL, now - 1000)).toBe(true);
    expect(pauseActive(UNTIL, now)).toBe(false);
    expect(pauseActive(null, now)).toBe(false);
  });
});

describe("while paused, counted actions are off and reading still works", () => {
  it("AutoFix, Magic Write and the weak-area card are off, with the banner's line as reason", () => {
    const paused = markup(true);
    expect(paused).toContain('data-autofix="paused"');
    expect(paused).not.toContain('data-autofix="ready"');
    expect(
      paused.match(/aria-disabled="true" aria-describedby="fair-use-pause-reason"/g)?.length,
    ).toBeGreaterThanOrEqual(4);
    // Not paused: nothing is off.
    const open = markup(false);
    expect(open).toContain('data-autofix="ready"');
    expect(open).not.toContain("fair-use-pause-reason");
  });

  it("the Re-score popup's Scan my CV is off", () => {
    const html = renderToStaticMarkup(
      createElement(RescorePopup, {
        // The other mode with no file: nothing else is missing, so only the pause turns it off.
        pageType: "smart_target",
        scanSessionId: "scan1",
        score: "64",
        mode: "general",
        onModeChange: () => undefined,
        careerLevel: "mid",
        usage: undefined,
        onClose: () => undefined,
        onStarted: () => undefined,
        onLimit: () => undefined,
        paused: true,
      }),
    );
    expect(html).toMatch(/aria-disabled="true"[^>]*aria-describedby="fair-use-pause-reason"/);
  });

  it("approve, reject and Undo have no pause check", () => {
    const source = readFileSync(join(ROOT, "lib", "scan", "autofix.ts"), "utf8");
    for (const name of ["respondAutoFix", "undoChange"]) {
      const start = source.indexOf(`export function ${name}`);
      const rest = source.slice(start);
      const body = rest.slice(0, rest.search(/\r?\n\}\r?\n/));
      expect(body, name).not.toMatch(/paused|pause/i);
    }
  });
});

describe("a request refused for the pause closes its popup and starts the banner", () => {
  const refused = vi.fn<typeof fetch>(
    async () =>
      new Response(JSON.stringify({ code: "fair_use_paused", message: "x", pause_until: UNTIL }), {
        status: 429,
      }),
  );

  it("the answer's pause_until reaches the page", async () => {
    const answer = await apiRequest({
      method: "POST",
      path: "/api/scan/general",
      response: ScanUploadResponse,
      fetchFn: refused,
    });
    expect(pausedUntil(answer)).toBe(UNTIL);
    expect(autoFixOutcome({ kind: "error", code: "fair_use_paused", pauseUntil: UNTIL })).toEqual({
      kind: "paused",
      until: UNTIL,
    });
    expect(
      magicWriteOutcome({ kind: "error", code: "fair_use_paused", pauseUntil: UNTIL }),
    ).toEqual({ kind: "paused", until: UNTIL });
  });

  it("each popup closes on it and hands the end time to the page", () => {
    const read = (file: string) => readFileSync(join(ROOT, "components", "results", file), "utf8");
    // AutoFix and Magic Write: close, then onPaused with the end time.
    expect(read("AutoFix.tsx")).toMatch(
      /case "paused":[\s\S]{0,200}onPaused\?\.\(outcome\.until\);\s*onClose\(\);/,
    );
    expect(read("MagicWrite.tsx")).toMatch(
      /outcome\.kind === "paused"[\s\S]{0,200}onPaused\?\.\(outcome\.until\);\s*onClose\(\);/,
    );
    // Re-score: before anything else is shown, the top bar closes the popup and starts the pause.
    expect(read("RescorePopup.tsx")).toMatch(/pausedUntil\(result\)[\s\S]{0,120}onPaused\(until\)/);
    expect(read("ResultsTopBar.tsx")).toMatch(/closePopups\(\);\s*onPaused\(until\);/);
  });
});

describe("the banner and the buttons come back when the time passes", () => {
  it("ends at pause_until, without a reload, and the timer is cleared on unmount", () => {
    vi.useFakeTimers();
    const now = Date.parse(UNTIL) - 60_000;
    vi.setSystemTime(now);
    const onEnd = vi.fn();
    whenPauseEnds(UNTIL, onEnd, now);
    vi.advanceTimersByTime(59_999);
    expect(onEnd).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
    // Cleared before the end (the page closed): nothing happens.
    const unmounted = vi.fn();
    const clear = whenPauseEnds(UNTIL, unmounted, now);
    clear();
    vi.advanceTimersByTime(120_000);
    expect(unmounted).not.toHaveBeenCalled();
  });
});
