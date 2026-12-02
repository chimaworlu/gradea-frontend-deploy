"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { UsageResponse } from "../../lib/api/shared";
import { createUsageRefresher, type UsageRefresher } from "../../lib/scan/usage-refresh";
import { fetchUsage } from "../../lib/scan/usage";

/**
 * The page's one usage state for a signed-in PRO user (D2, PRD FR-29): asked on load, again when
 * the window gets focus or the tab comes back (at most once every 30 seconds), and after every
 * AutoFix, Magic Write or Re-score request. Free and guests make no request.
 */
export function usePageUsage({
  pro,
  onPauseUntil,
}: {
  pro: boolean;
  onPauseUntil: (until: string) => void;
}): { usage: UsageResponse | undefined; afterAction: () => void } {
  const [usage, setUsage] = useState<UsageResponse | undefined>(undefined);
  const refresher = useRef<UsageRefresher | undefined>(undefined);
  const isPro = useEffectEvent(() => pro);
  const take = useEffectEvent((next: UsageResponse) => {
    setUsage(next);
    if (next.pause_until !== null) onPauseUntil(next.pause_until);
  });

  useEffect(() => {
    if (!pro) return undefined;
    const current = createUsageRefresher({
      pro: () => isPro(),
      fetchUsage: () => fetchUsage(),
      onUsage: (next) => take(next),
      now: () => Date.now(),
    });
    refresher.current = current;
    current.load();
    const onVisible = () => {
      if (!document.hidden) current.onReturn();
    };
    const onFocus = () => current.onReturn();
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener("focus", onFocus);
    return () => {
      current.stop();
      refresher.current = undefined;
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener("focus", onFocus);
    };
  }, [pro]);

  return { usage, afterAction: () => refresher.current?.afterAction() };
}
