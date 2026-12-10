"use client";

import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { MARKETING_TYPING_MS_PER_CHARACTER } from "../../lib/config";
import { onceHalfVisible, typedText } from "../../lib/marketing/motion";
import { useReducedMotion } from "../../lib/marketing/use-reduced-motion";
import styles from "./motion.module.css";

/** Where a typing text is: waiting to be half visible, typing, or finished. */
export type TypingPhase = "waiting" | "typing" | "done";

/**
 * Types `text` once, about 30ms a character, from when `target` is about half visible (G1 notes,
 * "Typing text rule"). Reduced motion gives the finished text at once. `stop()` ends it where it
 * is, for a field the visitor focused.
 */
export function useTyping(
  text: string,
  target: RefObject<Element | null>,
): { shown: string; phase: TypingPhase; stop: () => void } {
  const reduced = useReducedMotion();
  const [phase, setPhase] = useState<TypingPhase>("waiting");
  const [shown, setShown] = useState("");
  const timer = useRef<number | undefined>(undefined);

  const stopTimer = useCallback(() => {
    if (timer.current !== undefined) window.clearInterval(timer.current);
    timer.current = undefined;
  }, []);

  const stop = useCallback(() => {
    stopTimer();
    setPhase("done");
  }, [stopTimer]);

  useEffect(() => {
    const element = target.current;
    if (element === null || reduced) return;
    const stopWatching = onceHalfVisible(element, () => {
      const started = performance.now();
      setPhase("typing");
      timer.current = window.setInterval(() => {
        const next = typedText(text, performance.now() - started);
        setShown(next);
        if (next === text) {
          stopTimer();
          setPhase("done");
        }
      }, MARKETING_TYPING_MS_PER_CHARACTER);
    });
    return () => {
      stopWatching();
      stopTimer();
    };
  }, [text, target, stopTimer, reduced]);

  // Reduced motion: the finished text at once, no typing.
  if (reduced) return { shown: text, phase: "done", stop };
  return { shown, phase, stop };
}

/**
 * Sample text that types itself, with a thin caret that goes when it finishes. Screen readers get
 * the whole text once; the typing itself is hidden from them. Before it starts the text keeps its
 * space but is not drawn; with reduced motion or no JavaScript it is drawn finished.
 */
export function TypingText({ text, className }: { text: string; className?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const { shown, phase } = useTyping(text, box);
  return (
    <span ref={box} className={`${styles.typing} ${className ?? ""}`} data-typing={phase}>
      <span className={styles.visuallyHidden}>{text}</span>
      <span aria-hidden="true" className={styles.typed}>
        {/* The full text holds the final size, so nothing below moves while it types. */}
        <span className={styles.ghost} data-typing-ghost>
          {text}
        </span>
        <span className={styles.typedText}>
          {phase === "waiting" ? "" : shown}
          {phase === "typing" ? <span className={styles.caret} /> : null}
        </span>
      </span>
    </span>
  );
}

/**
 * A placeholder that types itself once, then stays (G1 notes). As soon as the visitor focuses
 * the field the typing stops; a placeholder still typing is cleared, so the field is empty and
 * usable. Pass the returned ref and placeholder to the input or textarea.
 */
export function useTypingPlaceholder<T extends HTMLInputElement | HTMLTextAreaElement>(
  text: string,
): { ref: RefObject<T | null>; placeholder: string } {
  const ref = useRef<T>(null);
  const { shown, phase, stop } = useTyping(text, ref);
  const [cleared, setCleared] = useState(false);
  const finished = phase === "done";

  // Focus before or during the typing ends it with an empty placeholder; after it, nothing changes.
  useEffect(() => {
    const field = ref.current;
    if (field === null || finished) return;
    const onFocus = () => {
      stop();
      setCleared(true);
    };
    field.addEventListener("focus", onFocus);
    return () => field.removeEventListener("focus", onFocus);
  }, [finished, stop]);

  return { ref, placeholder: cleared ? "" : shown };
}

/**
 * Text typed by a sequence: `typedMs` is how long it has been typing (below 0 it has not
 * started). Drawn like TypingText: the full text holds the space and is what screen readers get.
 */
export function TypedText({ text, typedMs }: { text: string; typedMs: number }) {
  const shown = typedText(text, typedMs);
  return (
    <span className={styles.typing}>
      <span className={styles.visuallyHidden}>{text}</span>
      <span aria-hidden="true" className={styles.typed}>
        <span className={styles.ghost}>{text}</span>
        <span className={styles.typedText}>
          {shown}
          {typedMs >= 0 && shown !== text ? <span className={styles.caret} /> : null}
        </span>
      </span>
    </span>
  );
}
