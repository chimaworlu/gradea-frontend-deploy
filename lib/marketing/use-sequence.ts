import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { loadGsap } from "./gsap";
import { onceHalfVisible } from "./motion";
import { FINISHED } from "./sequence";
import { useReducedMotion } from "./use-reduced-motion";

/**
 * The clock of a sequence that plays once: from when `target` is about half visible, or at once
 * with `onLoad`. GSAP loads only when it starts. `finish` ends it at the finished state, which is
 * what a visitor's click does. Reduced motion is finished from the start.
 *
 * While `waiting` the section is drawn finished underneath and the CSS hides what will play in
 * (data-reveal), so it is there without JavaScript and keeps its size.
 */
export function useSequence(
  target: RefObject<Element | null>,
  totalMs: number,
  { onLoad = false }: { onLoad?: boolean } = {},
): { ms: number; waiting: boolean; finish: () => void } {
  const reduced = useReducedMotion();
  const [ms, setMs] = useState<number | undefined>(undefined);
  const ended = useRef(false);
  const stop = useRef<(() => void) | undefined>(undefined);

  const finish = useCallback(() => {
    ended.current = true;
    stop.current?.();
    setMs(FINISHED);
  }, []);

  useEffect(() => {
    const element = target.current;
    if (element === null || reduced || ended.current) return;
    let left = false;
    const start = () => {
      loadGsap().then(
        (gsap) => {
          if (left || ended.current) return;
          const clock = { ms: 0 };
          setMs(0);
          const tween = gsap.to(clock, {
            ms: totalMs,
            duration: totalMs / 1000,
            ease: "none",
            onUpdate: () => setMs(clock.ms),
            onComplete: finish,
          });
          stop.current = () => tween.kill();
        },
        // Without GSAP there is nothing to play: show it finished, as with reduced motion.
        () => {
          if (!left) finish();
        },
      );
    };
    const stopWatching = onLoad ? undefined : onceHalfVisible(element, start);
    if (onLoad) start();
    return () => {
      left = true;
      stopWatching?.();
      stop.current?.();
    };
  }, [target, totalMs, onLoad, reduced, finish]);

  if (reduced) return { ms: FINISHED, waiting: false, finish };
  return { ms: ms ?? FINISHED, waiting: ms === undefined, finish };
}
