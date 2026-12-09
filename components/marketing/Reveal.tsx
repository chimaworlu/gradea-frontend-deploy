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
