"use client";

import { useRef } from "react";
import { ABOUT_HERO_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { ABOUT_HERO_MS, aboutHeroFrame } from "../../../lib/marketing/about";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import intro from "../general/GeneralHero.module.css";
import { ScoreCard } from "../general/ScoreCard";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { hero: text } = getContent("marketing/about");

/** One item of the hero's text, in its order: 0.1s apart (G8 notes, "Hero"). */
function item(index: number, className: string | undefined) {
  const props = revealItemProps(index, { effect: "fade", staggerMs: ABOUT_HERO_STAGGER_MS });
  return { ...props, className: `${props.className} ${className ?? ""}` };
}

/**
 * G8 Hero: the eyebrow, heading and line fade in one after another, then the four step pills, left
 * to right. The General page's sample card fades and rises, then its ring fills and its bars grow.
 * Every part waits at its start in the page itself, so nothing finished shows first.
 */
export function AboutHero() {
  const card = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(card, ABOUT_HERO_MS);
  const frame = aboutHeroFrame(ms);
  return (
    <MarketingSection label={text.title}>
      <div className={intro.layout}>
        <RevealGroup className={intro.intro}>
          <p {...item(0, intro.eyebrow)}>{text.eyebrow}</p>
          <h1 {...item(1, intro.title)}>{text.title}</h1>
          <p {...item(2, intro.line)}>{text.line}</p>
          <ul className={styles.pills} aria-label={text.stepsLabel}>
            {text.steps.map((step, index) => (
              <li key={step.number} {...item(3 + index, styles.pill)} data-first={index === 0}>
                <span className={styles.pillNumber}>{step.number}</span> {step.label}
              </li>
            ))}
          </ul>
        </RevealGroup>
        <div
          ref={card}
          className={styles.cardIn}
          data-reveal={waiting ? "waiting" : "shown"}
          data-shown={frame.cardShown}
        >
          <ScoreCard key={stage} frame={frame.card} waiting={waiting} />
        </div>
      </div>
    </MarketingSection>
  );
}
