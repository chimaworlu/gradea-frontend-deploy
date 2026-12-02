"use client";

import { useEffect, useState } from "react";
import { getContent } from "../../lib/content";
import { pauseActive, pauseBody, whenPauseEnds } from "../../lib/scan/pause";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./fair-use.module.css";

// D2 Fair-use pause (Build Plan Phase 4, PRD FR-29): the banner under the top bar and the state
// that turns the counted actions off while a PRO user is paused.

/** The banner's line, which every paused button points to as its reason. */
export const PAUSE_REASON_ID = "fair-use-pause-reason";

/**
 * When the pause ends, from the usage on load or from a refused request. Undefined when there is
 * none or it has passed; a timer clears it at the end, so the banner goes and the buttons come
 * back without a reload.
 */
export function usePause(): { until: string | undefined; pauseUntil: (until: string) => void } {
  const [until, setUntil] = useState<string | undefined>(undefined);

  useEffect(() => {
    if (until === undefined) return undefined;
    return whenPauseEnds(until, () => setUntil(undefined), Date.now());
  }, [until]);

  return {
    until,
    pauseUntil: (next) => {
      if (pauseActive(next, Date.now())) setUntil(next);
    },
  };
}

/** "Let's take a short break" and when the person can keep going (D2 pauseBanner). */
export function FairUseBanner({ until, timeZone }: { until: string; timeZone?: string }) {
  const text = getContent("app/fair-use").banner;
  return (
    <div className={`${styles.banner} ${styles.spaced}`} role="status">
      <span className={styles.icon}>
        <FieldIcon name="pause" />
      </span>
      <div className={styles.text}>
        <p className={styles.title}>{text.title}</p>
        <p id={PAUSE_REASON_ID} className={styles.body}>
          {pauseBody(until, timeZone)}
        </p>
      </div>
    </div>
  );
}
