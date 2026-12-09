import { HOME_TRUST_CARD_MS, HOME_TRUST_PILL_MS } from "../config";
import type { Gsap } from "./gsap";
import { trustSchedule, type TrustAction } from "./trust";

export type TrustTimeline = ReturnType<Gsap["timeline"]>;

const seconds = (ms: number) => ms / 1000;
/** Fade and slide only, no bounce (design-system-rules section 7). */
const EASE = "power2.out";

/** The attributes the Trust markup carries so the timeline can find its cards and pills. */
export const TRUST_CARD_ATTRIBUTE = "data-trust-card";
export const TRUST_PILL_ATTRIBUTE = "data-trust-pill";

/**
 * Plays the Trust section once, from `trustSchedule()` (G1 notes, "Trust section"). Cards and
 * pills start where the CSS holds them (faded, a little lower; the distances are tokens there)
 * and GSAP brings them to rest. Strikes and typing go through `dispatch`, so React draws them.
 */
export function playTrust(
  gsap: Gsap,
  section: HTMLElement,
  dispatch: (action: TrustAction) => void,
): TrustTimeline {
  const timeline = gsap.timeline();
  const find = (attribute: string, key: string) => section.querySelector(`[${attribute}="${key}"]`);

  for (const step of trustSchedule()) {
    const at = seconds(step.at);
    switch (step.kind) {
      case "card": {
        const card = find(TRUST_CARD_ATTRIBUTE, step.card);
        if (card !== null) {
          timeline.to(
            card,
            { opacity: 1, y: 0, duration: seconds(HOME_TRUST_CARD_MS), ease: EASE },
            at,
          );
        }
        break;
      }
      case "pill": {
        const pill = find(TRUST_PILL_ATTRIBUTE, step.pill);
        if (pill !== null) {
          timeline.to(
            pill,
            { opacity: 1, y: 0, duration: seconds(HOME_TRUST_PILL_MS), ease: EASE },
            at,
          );
        }
        break;
      }
      case "strike":
        timeline.call(() => dispatch({ type: "strike", pill: step.pill }), undefined, at);
        break;
      case "type":
        timeline.call(() => dispatch({ type: "type", characters: step.characters }), undefined, at);
        break;
      case "finish":
        timeline.call(() => dispatch({ type: "finish" }), undefined, at);
        break;
    }
  }
  return timeline;
}
