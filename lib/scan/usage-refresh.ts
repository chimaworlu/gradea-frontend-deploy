import type { ApiResult } from "../api/client";
import type { UsageResponse } from "../api/shared";

// The usage on the results pages (PRD FR-29, D2): read for signed-in PRO users only, so the
// fair-use pause shows as soon as it starts. One refresher per page, shared by the top bar, the
// banner and the buttons, so there is one request, never one per component (AGENTS.md section 5).

/** The least time between two refreshes on focus or on the tab coming back: 30 seconds. */
export const USAGE_REFRESH_GAP_MS = 30_000;

export type UsageRefresher = {
  /** On page load. */
  load: () => void;
  /** The window got focus again or the tab became visible: at most once every 30 seconds. */
  onReturn: () => void;
  /** An AutoFix, Magic Write or Re-score request finished or was refused. */
  afterAction: () => void;
  /** The page is going away: late answers are dropped. */
  stop: () => void;
};

/**
 * Asks GET /api/usage for PRO only (Free and guests are never paused and make no request). A
 * failed request changes nothing: no message, and the buttons stay as they are, as a refused
 * request still starts the pause by itself.
 */
export function createUsageRefresher(input: {
  pro: () => boolean;
  fetchUsage: () => Promise<ApiResult<UsageResponse>>;
  onUsage: (usage: UsageResponse) => void;
  now: () => number;
}): UsageRefresher {
  let lastAt: number | undefined;
  let inFlight = false;
  let stopped = false;

  const ask = () => {
    if (stopped || inFlight || !input.pro()) return;
    inFlight = true;
    lastAt = input.now();
    void input.fetchUsage().then((answer) => {
      inFlight = false;
      if (!stopped && answer.kind === "ok") input.onUsage(answer.data);
    });
  };

  return {
    load: ask,
    onReturn: () => {
      if (lastAt !== undefined && input.now() - lastAt < USAGE_REFRESH_GAP_MS) return;
      ask();
    },
    afterAction: ask,
    stop: () => {
      stopped = true;
    },
  };
}
