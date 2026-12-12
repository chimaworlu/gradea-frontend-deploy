"use client";

import { useEffect, useId, useRef, useState, type MouseEvent } from "react";
import { HOW_READING_LINE } from "../../../lib/config";
import { goToSection, readingSection } from "../../../lib/marketing/how-it-works";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { FieldIcon } from "../../icons/FieldIcon";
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
 *
 * Below the desktop breakpoint the list folds into one slim button that names the section being
 * read and opens the list (a disclosure). Picking a section, the button again, Escape or a tap
 * outside closes it. From 1024 the button is hidden and the list always shows (G5 and G6 notes).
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
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const panelId = useId();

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

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (event.target instanceof Node && root.current?.contains(event.target)) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  function onClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    // A new tab or window is the browser's own business.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    setOpen(false);
    if (!goToSection(window, id, reduced)) return;
    picked.current = id;
    setActive(id);
  }

  return (
    <nav
      ref={root}
      className={styles.contents}
      aria-label={label}
      onBlur={(event) => {
        // Keyboard focus moving out of the contents closes the phone list.
        const next = event.relatedTarget;
        if (!(next instanceof Node) || !event.currentTarget.contains(next)) setOpen(false);
      }}
    >
      <button
        ref={button}
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((was) => !was)}
      >
        <span className={styles.toggleLabel}>{label}</span>
        <span className={styles.toggleCurrent}>
          {sections.find((section) => section.id === active)?.title}
        </span>
        <FieldIcon name="chevronDown" className={styles.toggleChevron} />
      </button>
      <div id={panelId} className={styles.panel} data-open={open}>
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
      </div>
    </nav>
  );
}
