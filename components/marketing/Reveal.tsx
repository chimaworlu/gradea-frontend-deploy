"use client";

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { onceHalfVisible, revealDelay } from "../../lib/marketing/motion";
import { useReducedMotion } from "../../lib/marketing/use-reduced-motion";
import styles from "./motion.module.css";

export type RevealEffect = "fade" | "slide" | "grow";

/**
 * A block that fades in (and slides up, or grows) once, when about half of it is visible
 * (Marketing dev notes, "Animation rules"). No bounce. With reduced motion, or without
 * JavaScript, it is drawn finished. `index` staggers items in one group, 0.08s apart.
 */
export function Reveal({
  children,
  effect = "slide",
  index = 0,
  className,
}: {
  children: ReactNode;
  effect?: RevealEffect;
  index?: number;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const shown = reduced || revealed;

  useEffect(() => {
    const element = box.current;
    if (element === null || reduced) return;
    return onceHalfVisible(element, () => setRevealed(true));
  }, [reduced]);

  const delay: CSSProperties = { transitionDelay: `${revealDelay(index)}ms` };
  return (
    <div
      ref={box}
      className={`${styles.reveal} ${styles[effect]} ${className ?? ""}`}
      data-reveal={shown ? "shown" : "waiting"}
      style={delay}
    >
      {children}
    </div>
  );
}

/**
 * A group that reveals together: once the group is about half visible, each item marked with
 * `revealItemProps` fades and rises in, 0.08s apart in its own order (G1 notes, "Questions"). With
 * reduced motion, or without JavaScript, every item is drawn finished.
 */
export function RevealGroup({ children, className }: { children: ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [revealed, setRevealed] = useState(false);
  const shown = reduced || revealed;

  useEffect(() => {
    const element = box.current;
    if (element === null || reduced) return;
    return onceHalfVisible(element, () => setRevealed(true));
  }, [reduced]);

  return (
    <div
      ref={box}
      className={`${styles.group} ${className ?? ""}`}
      data-reveal-group={shown ? "shown" : "waiting"}
    >
      {children}
    </div>
  );
}

/** How an item comes in: fades and rises 24, fades and rises a few pixels, or only fades. */
export type RevealItemEffect = "rise" | "lift" | "fade";

interface RevealItemOptions {
  effect?: RevealItemEffect;
  /** Between this item and the one before; 0.08s unless a section's notes say otherwise. */
  staggerMs?: number;
}

/** What an item inside a RevealGroup carries: its place in the group sets its delay. */
export function revealItemProps(
  index: number,
  { effect = "rise", staggerMs }: RevealItemOptions = {},
): {
  className: string;
  "data-reveal-item": true;
  "data-reveal-effect": RevealItemEffect;
  style: CSSProperties;
} {
  return {
    className: styles.groupItem ?? "",
    "data-reveal-item": true,
    style: {
      transitionDelay: `${staggerMs === undefined ? revealDelay(index) : index * staggerMs}ms`,
    },
    "data-reveal-effect": effect,
  };
}

/** One item of a RevealGroup, for blocks that are not rows of a list. */
export function RevealItem({
  index,
  children,
  className,
  ...options
}: {
  index: number;
  children: ReactNode;
  className?: string;
} & RevealItemOptions) {
  const props = revealItemProps(index, options);
  return (
    <div {...props} className={`${props.className} ${className ?? ""}`}>
      {children}
    </div>
  );
}
