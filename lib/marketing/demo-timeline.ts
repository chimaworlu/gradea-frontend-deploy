import {
  HOME_DEMO_COUNT_MS,
  HOME_DEMO_FIX_PRESS_MS,
  LAST_BEAT,
  demoFrame,
  demoSchedule,
  rewriteCharacters,
  rewriteTypingMs,
  type DemoAction,
  type DemoBeat,
  type DemoKind,
} from "./demo";
import type { Gsap } from "./gsap";

export type DemoTimeline = ReturnType<Gsap["timeline"]>;

const seconds = (ms: number) => ms / 1000;
/** Fade and slide only, no bounce (design-system-rules section 7). */
const EASE = "power2.out";
/** The scan line takes this share of beat 2 to finish, then fades. */
const SCAN_SHARE_OF_BEAT_2 = 0.5;
/** Job-specific: the CV slides in before the scan line crosses it. */
const CV_SLIDE_MS = 300;
const BAR_STAGGER_MS = 250;
const BAR_FILL_MS = 600;
const SCAN_FADE_MS = 250;
const TYPING_DELAY_MS = 200;
const PRESS_MS = 200;

/**
 * Plays one run of a demo from beat 1 (G1 notes, "Demo"): moves the beats on, counts the score,
 * fills the bars, types the rewrite and presses the picture's buttons, all through `dispatch`, and
 * moves the scan line. Beat timings come from lib/config.ts. Ends on beat 6 with "done".
 */
export function playDemo(
  gsap: Gsap,
  kind: DemoKind,
  dispatch: (action: DemoAction) => void,
  scan: HTMLElement | null,
): DemoTimeline {
  const timeline = gsap.timeline();
  const schedule = demoSchedule();
  const at = (beat: DemoBeat) => schedule.find((step) => step.beat === beat)?.at ?? 0;
  const beat2Ms = at(3) - at(2);

  for (const step of schedule) {
    timeline.call(() => dispatch({ type: "beat", beat: step.beat }), undefined, seconds(step.at));
  }

  const graded = demoFrame(kind, 2);
  const fixed = demoFrame(kind, LAST_BEAT);
  const scoreStarts = at(2) + (kind === "jobSpecific" ? CV_SLIDE_MS : 0);

  // The scan line: across the page, and for Job-specific across the job, then the CV.
  if (scan !== null) {
    const cross = (startMs: number, lengthMs: number) =>
      timeline.fromTo(
        scan,
        { top: "0%", autoAlpha: 1 },
        { top: "100%", duration: seconds(lengthMs), ease: "none" },
        seconds(startMs),
      );
    const scanEnds = at(2) + beat2Ms * SCAN_SHARE_OF_BEAT_2;
    if (kind === "general") cross(0, scanEnds);
    else {
      cross(0, at(2));
      cross(scoreStarts, scanEnds - scoreStarts);
    }
    timeline.to(scan, { autoAlpha: 0, duration: seconds(SCAN_FADE_MS) }, seconds(scanEnds));
  }

  const count = (from: number, to: number, startMs: number) => {
    const shown = { score: from };
    timeline.to(
      shown,
      {
        score: to,
        duration: seconds(HOME_DEMO_COUNT_MS),
        ease: EASE,
        onUpdate: () => dispatch({ type: "live", live: { score: Math.round(shown.score) } }),
      },
      seconds(startMs),
    );
  };

  // The bars fill one by one at beat 2, and the fixed category grows at beat 6.
  const bars = demoFrame(kind, 1).bars.map((bar) => bar.value);
  const fill = (index: number, from: number, to: number, startMs: number, lengthMs: number) => {
    const shown = { value: from };
    timeline.to(
      shown,
      {
        value: to,
        duration: seconds(lengthMs),
        ease: EASE,
        onUpdate: () => {
          bars[index] = Math.round(shown.value);
          dispatch({ type: "live", live: { bars: [...bars] } });
        },
      },
      seconds(startMs),
    );
  };

  count(0, graded.score, scoreStarts);
  graded.bars.forEach((bar, index) =>
    fill(index, 0, bar.value, at(2) + index * BAR_STAGGER_MS, BAR_FILL_MS),
  );

  // Beat 4: Fix this line presses itself after about a second.
  const press = (button: "fix" | "keep", startMs: number) => {
    timeline.call(
      () => dispatch({ type: "live", live: { pressed: button } }),
      undefined,
      seconds(startMs),
    );
    timeline.call(
      () => dispatch({ type: "live", live: { pressed: undefined } }),
      undefined,
      seconds(startMs + PRESS_MS),
    );
  };
  press("fix", at(4) + HOME_DEMO_FIX_PRESS_MS);

  // Beat 5: the rewrite types itself.
  const typingMs = rewriteTypingMs(kind);
  const typed = { characters: 0 };
  timeline.to(
    typed,
    {
      characters: rewriteCharacters(kind),
      duration: seconds(typingMs),
      ease: "none",
      onUpdate: () => dispatch({ type: "live", live: { typed: Math.floor(typed.characters) } }),
    },
    seconds(at(5) + TYPING_DELAY_MS),
  );

  // Beat 6: Keep is pressed, then the score counts up and the fixed category grows.
  press("keep", at(LAST_BEAT) - PRESS_MS);
  count(graded.score, fixed.score, at(LAST_BEAT));
  fixed.bars.forEach((bar, index) => {
    const before = graded.bars[index]?.value ?? 0;
    if (bar.value !== before) fill(index, before, bar.value, at(LAST_BEAT), HOME_DEMO_COUNT_MS);
  });

  timeline.call(
    () => dispatch({ type: "done" }),
    undefined,
    seconds(at(LAST_BEAT) + HOME_DEMO_COUNT_MS),
  );
  return timeline;
}
