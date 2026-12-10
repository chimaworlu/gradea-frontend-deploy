"use client";

import { useEffect, useRef, useState } from "react";
import { HOW_READING_LINE } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { readingSection } from "../../../lib/marketing/how-it-works";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import intro from "../general/GeneralHero.module.css";
import { MarketingSection } from "../MarketingShell";
import { HowPills } from "./HowPills";
import styles from "./HowHero.module.css";

const { hero: text } = getContent("marketing/how-it-works");
/** What a visitor does to scroll by hand, which gives the pills back to the scroll position. */
const BY_HAND = ["wheel", "touchmove", "keydown", "pointerdown"] as const;

/**
 * G11 Hero: the title, the line and the ten pills (G11 notes, "Hero"). The pill of the section
 * being read is active, one at a time. On desktop the pills come back as a slim bar under the nav
 * once the hero has scrolled away.
 */
export function HowHero() {
  const hero = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [active, setActive] = useState<string | undefined>(undefined);
  const [barShown, setBarShown] = useState(false);
  // A picked pill stays active until the visitor scrolls by hand: the pills in between do not
  // flash past, and a section too near the page's end to reach the top still gets its own pill.
  const picked = useRef<string | undefined>(undefined);

  useEffect(() => {
    let frame = 0;
    const read = () => {
      frame = 0;
      if (hero.current !== null && bar.current !== null) {
        // Out of view is behind the nav, which is where the bar sticks (its CSS "top").
        const navBottom = parseFloat(getComputedStyle(bar.current).top) || 0;
        setBarShown(hero.current.getBoundingClientRect().bottom <= navBottom);
      }
      if (picked.current !== undefined) return;
      const tops = text.pills.map(
        ({ id }) => document.getElementById(id)?.getBoundingClientRect().top ?? Infinity,
      );
      const index = readingSection(tops, window.innerHeight * HOW_READING_LINE);
      setActive(index === undefined ? undefined : text.pills[index]?.id);
    };
    const onScroll = () => {
      if (frame === 0) frame = requestAnimationFrame(read);
    };
    const release = () => {
      picked.current = undefined;
    };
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
  }, []);

  function pick(id: string) {
    const section = document.getElementById(id);
    if (section === null) return;
    picked.current = id;
    setActive(id);
    // The address can be shared; Back still leaves the page instead of stepping through pills.
    window.history.replaceState(window.history.state, "", `#${id}`);
    section.focus({ preventScroll: true });
    section.scrollIntoView({ behavior: reduced ? "instant" : "smooth" });
  }

  return (
    <>
      {/* First in the page, so it already sits under the nav when it shows. */}
      <div ref={bar} className={styles.bar} data-shown={barShown}>
        <div className={styles.barInner}>
          <HowPills slim active={active} reduced={reduced} onPick={pick} />
        </div>
      </div>
      <MarketingSection label={text.title}>
        <div ref={hero}>
          <div className={`${intro.intro} ${styles.intro}`}>
            <p className={intro.eyebrow}>{text.eyebrow}</p>
            <h1 className={`${intro.title} ${styles.fade}`}>{text.title}</h1>
            <p className={`${intro.line} ${styles.fade}`}>{text.line}</p>
          </div>
          <HowPills active={active} reduced={reduced} onPick={pick} />
        </div>
      </MarketingSection>
    </>
  );
}
