import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import type { ApiResult } from "../lib/api/client";
import type { UsageResponse } from "../lib/api/shared";
import { pauseShown } from "../lib/scan/pause";
import { USAGE_REFRESH_GAP_MS, createUsageRefresher } from "../lib/scan/usage-refresh";

const ROOT = join(__dirname, "..");
const UNTIL = "2026-12-03T14:00:00.000Z";

function usage(pauseUntil: string | null): UsageResponse {
  return {
    general: { used: 9, limit: null, remaining: null },
    job_specific: { used: 2, limit: null, remaining: null },
    reset_at: "2026-12-31T23:00:00.000Z",
    pause_until: pauseUntil,
  };
}

/** A refresher with a stand-in fetch and clock; answers arrive when the test lets them. */
function setUp(options: { pro: boolean; answer?: ApiResult<UsageResponse> }) {
  let time = 1_000_000;
  const fetchUsage = vi.fn(
    async () => options.answer ?? { kind: "ok" as const, data: usage(UNTIL) },
  );
  const onUsage = vi.fn();
  const refresher = createUsageRefresher({
    pro: () => options.pro,
    fetchUsage,
    onUsage,
    now: () => time,
  });
  return {
    refresher,
    fetchUsage,
    onUsage,
    advance: (ms: number) => {
      time += ms;
    },
  };
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

describe("the results page reads the usage for PRO", () => {
  it("asks once on load, and a pause_until in the answer shows the banner", async () => {
    const page = setUp({ pro: true });
    page.refresher.load();
    await settle();
    expect(page.fetchUsage).toHaveBeenCalledTimes(1);
    expect(page.onUsage).toHaveBeenCalledWith(usage(UNTIL));
    // The page takes the answer's pause_until for the banner.
    expect(pauseShown("pro", usage(UNTIL).pause_until ?? undefined)).toBe(true);
  });

  it("on focus or the tab coming back, at most once every 30 seconds", async () => {
    const page = setUp({ pro: true });
    page.refresher.load();
    await settle();
    page.advance(10_000);
    page.refresher.onReturn();
    page.refresher.onReturn();
    await settle();
    expect(page.fetchUsage).toHaveBeenCalledTimes(1);
    page.advance(USAGE_REFRESH_GAP_MS - 10_000);
    page.refresher.onReturn();
    await settle();
    expect(page.fetchUsage).toHaveBeenCalledTimes(2);
    page.advance(5_000);
    page.refresher.onReturn();
    await settle();
    expect(page.fetchUsage).toHaveBeenCalledTimes(2);
  });

  it("again after each AutoFix, Magic Write or Re-score request, with no wait", async () => {
    const page = setUp({ pro: true });
    page.refresher.load();
    await settle();
    page.refresher.afterAction();
    await settle();
    page.refresher.afterAction();
    await settle();
    expect(page.fetchUsage).toHaveBeenCalledTimes(3);
  });
});

describe("Free, guests and failures", () => {
  it("Free and guests make no usage request, whatever happens", async () => {
    const page = setUp({ pro: false });
    page.refresher.load();
    page.refresher.onReturn();
    page.refresher.afterAction();
    await settle();
    expect(page.fetchUsage).not.toHaveBeenCalled();
    expect(pauseShown("free", UNTIL)).toBe(false);
    expect(pauseShown("none", UNTIL)).toBe(false);
  });

  it("a failed request shows nothing and changes nothing", async () => {
    for (const answer of [
      { kind: "network" as const },
      { kind: "error" as const, code: "internal_error" as const },
    ]) {
      const page = setUp({ pro: true, answer });
      page.refresher.load();
      await settle();
      expect(page.fetchUsage).toHaveBeenCalledTimes(1);
      expect(page.onUsage).not.toHaveBeenCalled();
    }
  });

  it("the page shares one usage state: the top bar no longer asks for its own while given it", () => {
    const screen = readFileSync(join(ROOT, "components", "results", "ResultsScreen.tsx"), "utf8");
    expect(screen).toContain("usePageUsage(");
    expect(screen).not.toContain("fetchUsage(");
    const bar = readFileSync(join(ROOT, "components", "results", "ResultsTopBar.tsx"), "utf8");
    expect(bar).toMatch(/if \(pageUsage !== undefined\) return pageUsage;/);
  });
});
