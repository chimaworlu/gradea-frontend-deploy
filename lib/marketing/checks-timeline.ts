import { HOME_CHECKS_COUNT_MS, HOME_CHECKS_LEAVE_MS, HOME_CHECKS_LINE_STAGGER_MS } from "../config";
import { checksCategory, revealSteps, type ChecksAction } from "./checks";
import type { Gsap } from "./gsap";

export type ChecksTimeline = ReturnType<Gsap["timeline"]>;

const seconds = (ms: number) => ms / 1000;
/** Fade and slide only, no bounce (design-system-rules section 7). */
const EASE = "power2.out";

/** When each part of a switch happens, in ms from its start (tested in plain numbers). */
export function checksSwitchSchedule(index: number, leave: boolean) {
  const showAt = leave ? HOME_CHECKS_LEAVE_MS : 0;
  const linesAt = showAt + HOME_CHECKS_COUNT_MS;
  const steps = Array.from({ length: revealSteps(index) }, (_, step) => ({
    step: step + 1,
    at: linesAt + step * HOME_CHECKS_LINE_STAGGER_MS,
  }));
  const settleAt = (steps.at(-1)?.at ?? linesAt) + HOME_CHECKS_LINE_STAGGER_MS;
  return { showAt, countMs: HOME_CHECKS_COUNT_MS, steps, settleAt };
}

/**
 * Plays one preview switch (G1 notes, "What Gradea checks"): the old content fades out, then the
 * score counts up, the lines slide up one after another with their green checks, the flagged
 * line's amber flag and tag come last, then the note. Everything goes through `dispatch`; the
 * fades are CSS on the state.
 */
export function playChecksSwitch(
  gsap: Gsap,
  index: number,
  leave: boolean,
  dispatch: (action: ChecksAction) => void,
): ChecksTimeline {
  const timeline = gsap.timeline();
  const { showAt, countMs, steps, settleAt } = checksSwitchSchedule(index, leave);

  if (leave) timeline.call(() => dispatch({ type: "leave" }), undefined, 0);
  timeline.call(() => dispatch({ type: "show" }), undefined, seconds(showAt));

  const counter = { value: 0 };
  timeline.to(
    counter,
    {
      value: checksCategory(index).score,
      duration: seconds(countMs),
      ease: EASE,
      onUpdate: () => dispatch({ type: "count", value: counter.value }),
    },
    seconds(showAt),
  );

  for (const { step, at } of steps) {
    timeline.call(() => dispatch({ type: "step", value: step }), undefined, seconds(at));
  }
  timeline.call(() => dispatch({ type: "settle" }), undefined, seconds(settleAt));
  return timeline;
}
