"use client";

import { useEffect, useReducer, useRef, type KeyboardEvent, type TransitionEvent } from "react";
import { HERO_PEEK_DELAY_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { HERO_MODES, entranceOrder, nextTab, type HeroMode } from "./hero-tabs";
import styles from "./HomeHero.module.css";

export type Peek = "waiting" | "out" | "back" | "done";
export type PeekAction = "start" | "arrived" | "cancel";

/** The one-time peek: the block goes halfway out, comes back, and is done. Never starts twice. */
export function peekReducer(peek: Peek, action: PeekAction): Peek {
  if (action === "cancel") return "done";
  if (action === "start") return peek === "waiting" ? "out" : peek;
  if (peek === "out") return "back";
  return peek === "back" ? "done" : peek;
}

// Once per page load, also when the visitor moves to another page of the site and returns.
let peekUsed = false;

/**
 * The hero's General / Job-specific switch, a tab list. The pale block slides to the picked tab.
 * About a second after the heading settles the block peeks halfway at the other tab and settles
 * back, to show that there are two; the mode does not change. A hover, focus or press on the
 * switch cancels it. Reduced motion: no peek and no slide.
 */
export function HeroModeToggle({
  mode,
  onModeChange,
  titleId,
  tabId,
  panelId,
  order,
}: {
  mode: HeroMode;
  onModeChange: (mode: HeroMode) => void;
  titleId: string;
  tabId: (mode: HeroMode) => string;
  panelId: string;
  order: number;
}) {
  const text = getContent("marketing/home").hero;
  const list = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [peek, dispatch] = useReducer(peekReducer, "waiting");
  const atFirst = mode === HERO_MODES[0];

  useEffect(() => {
    const title = document.getElementById(titleId);
    if (peekUsed || reduced || !atFirst || title === null) return;
    let left = false;
    let timer: number | undefined;
    const start = () => {
      if (peekUsed) return;
      peekUsed = true;
      // The pointer or focus may have been there since before the page was ready.
      const inUse = list.current?.matches(":hover, :focus-within") ?? true;
      dispatch(inUse ? "cancel" : "start");
    };
    const settled = title.getAnimations({ subtree: true }).map((animation) => animation.finished);
    Promise.all(settled).then(
      () => {
        if (!left) timer = window.setTimeout(start, HERO_PEEK_DELAY_MS);
      },
      // The heading's animation was cut short (the page is going away): nothing to peek after.
      () => dispatch("cancel"),
    );
    return () => {
      left = true;
      window.clearTimeout(timer);
    };
  }, [titleId, reduced, atFirst]);

  function cancelPeek() {
    peekUsed = true;
    dispatch("cancel");
  }

  function onTransitionEnd(event: TransitionEvent<HTMLDivElement>) {
    // The block's own slide, not a tab's colours.
    if (event.target === event.currentTarget && event.propertyName === "transform") {
      dispatch("arrived");
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(HERO_MODES, mode, event.key);
    if (next === undefined) return;
    event.preventDefault();
    onModeChange(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <div
      ref={list}
      className={`${styles.modes} ${styles.follow}`}
      style={entranceOrder(order)}
      role="tablist"
      aria-label={text.modeLabel}
      data-mode={mode}
      data-peek={atFirst ? peek : "done"}
      onKeyDown={onKeyDown}
      onPointerEnter={cancelPeek}
      onPointerDown={cancelPeek}
      onFocus={cancelPeek}
      onTransitionEnd={onTransitionEnd}
    >
      {HERO_MODES.map((value) => (
        <button
          key={value}
          id={tabId(value)}
          type="button"
          role="tab"
          className={styles.mode}
          aria-selected={mode === value}
          aria-controls={panelId}
          tabIndex={mode === value ? 0 : -1}
          onClick={() => onModeChange(value)}
        >
          {text.modes[value]}
        </button>
      ))}
    </div>
  );
}
