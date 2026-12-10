import { ATS_READ, LAST_STAGE, atsSchedule, type AtsAction } from "./ats";
import type { Gsap } from "./gsap";

export type AtsTimeline = ReturnType<Gsap["timeline"]>;

const seconds = (ms: number) => ms / 1000;
/** Fade and slide only, no bounce (design-system-rules section 7). */
const EASE = "power2.out";
const SCAN_FADE_MS = 250;

/**
 * Plays one run of the ATS panel from state 1 (G1 notes, "ATS section"): moves the states on
 * through `dispatch`, moves the scan line down the CV in state 2, and counts the score to 5 of 6
 * in state 4. Timings come from lib/config.ts. Ends on state 4 with "finish".
 */
export function playAts(
  gsap: Gsap,
  dispatch: (action: AtsAction) => void,
  scan: HTMLElement | null,
): AtsTimeline {
  const timeline = gsap.timeline();
  const { stages, countMs } = atsSchedule();

  for (const step of stages) {
    timeline.call(
      () => dispatch({ type: "stage", stage: step.stage }),
      undefined,
      seconds(step.at),
    );
  }

  // State 2: the glowing line crosses the CV from top to bottom, then fades.
  const scanStart = stages.find((step) => step.stage === 2)?.at ?? 0;
  const scanEnd = stages.find((step) => step.stage === 3)?.at ?? scanStart;
  if (scan !== null) {
    timeline.fromTo(
      scan,
      { top: "0%", autoAlpha: 1 },
      { top: "100%", duration: seconds(scanEnd - scanStart - SCAN_FADE_MS), ease: "none" },
      seconds(scanStart),
    );
    timeline.to(scan, { autoAlpha: 0, duration: seconds(SCAN_FADE_MS), ease: EASE });
  }

  // State 4: the score counts up while the bar fills.
  const resultAt = stages.find((step) => step.stage === LAST_STAGE)?.at ?? scanEnd;
  const counter = { read: 0 };
  timeline.to(
    counter,
    {
      read: ATS_READ,
      duration: seconds(countMs),
      ease: EASE,
      onUpdate: () => dispatch({ type: "count", read: counter.read }),
    },
    seconds(resultAt),
  );
  timeline.call(() => dispatch({ type: "finish" }), undefined, seconds(resultAt + countMs));
  return timeline;
}
