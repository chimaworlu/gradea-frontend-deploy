"use client";

import { useEffect, useRef, useState, type MouseEvent } from "react";
import { HOW_READING_LINE } from "../../../lib/config";
import { goToSection, readingSection } from "../../../lib/marketing/how-it-works";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import styles from "./Legal.module.css";

/** What a visitor does to scroll by hand, which gives the list back to the scroll position. */
const BY_HAND = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/** At the very end of the page the last section is the one being read, however short it is. */
export function legalReading(tops: readonly number[], line: number, atEnd: boolean): number {
  return atEnd ? tops.length - 1 : readingSection(tops, line);
}

/**
 * The contents list of a reading page, Privacy (G5) and Terms (G6): plain links to each section, so
 * they work without JavaScript. The section being read has ink text and an ink left rule. A click
 * scrolls there (a jump with reduced motion), the same way as the How it works pills, and that item
 * stays active until the visitor scrolls by hand.
 */
export function LegalContents({
  label,
  sections,
}: {
  label: string;
  sections: readonly { id: string; title: string }[];
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(sections[0]?.id);
  const picked = useRef<string | undefined>(undefined);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      if (picked.current !== undefined) {
        setActive(picked.current);
        return;
      }
      const tops = sections.map(
        ({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
      );
      const page = document.documentElement;
      const atEnd =
        window.scrollY > 0 && window.innerHeight + window.scrollY >= page.scrollHeight - 1;
      setActive(sections[legalReading(tops, window.innerHeight * HOW_READING_LINE, atEnd)]?.id);
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(read);
    };
    const release = () => {
      picked.current = undefined;
    };
    // A link to a section (/privacy#your-rights) has already scrolled there: it is active, as if
    // picked. Not when Back returned to another place on the page.
    const linked = sections.find(({ id }) => `#${id}` === window.location.hash)?.id;
    const top = linked && document.getElementById(linked)?.getBoundingClientRect().top;
    if (typeof top === "number" && top >= 0 && top < window.innerHeight) picked.current = linked;
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    for (const event of BY_HAND) window.addEventListener(event, release, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      for (const event of BY_HAND) window.removeEventListener(event, release);
    };
  }, [sections]);

  function onClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    // A new tab or window is the browser's own business.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!goToSection(window, id, reduced)) return;
    picked.current = id;
    setActive(id);
  }

  return (
    <nav className={styles.contents} aria-label={label}>
      <ul className={styles.list}>
        {sections.map((section) => (
          <li key={section.id}>
            <a
              href={`#${section.id}`}
              className={styles.item}
              aria-current={section.id === active ? "location" : undefined}
              onClick={(event) => onClick(event, section.id)}
            >
              {section.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
