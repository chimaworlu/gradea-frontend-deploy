"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { HERO_MS, heroFrame } from "../../../lib/marketing/general";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { HeroUpload } from "../HeroUpload";
import { MarketingSection } from "../MarketingShell";
import { ScoreCard } from "./ScoreCard";
import styles from "./GeneralHero.module.css";

const { hero: text } = getContent("marketing/general-analysis");

/**
 * G2 Hero: the title and the shared upload box on the left, the sample score card on the right
 * (G2 notes, "Hero"). The card plays once on load: the ring fills to 63, the status fades in, then
 * the four bars grow one after another. Reduced motion shows it finished.
 */
export function GeneralHero() {
  const card = useRef<HTMLDivElement>(null);
  const { ms, waiting } = useSequence(card, HERO_MS, { onLoad: true });

  return (
    <MarketingSection label={text.title}>
      <div className={styles.layout}>
        <div className={styles.intro}>
          <p className={styles.eyebrow}>{text.eyebrow}</p>
          <h1 className={styles.title}>{text.title}</h1>
          <p className={styles.line}>{text.line}</p>
          <div className={styles.upload}>
            <HeroUpload />
          </div>
          <p className={styles.reassurance}>{text.reassurance}</p>
        </div>

        <ScoreCard ref={card} frame={heroFrame(ms)} waiting={waiting} />
      </div>
    </MarketingSection>
  );
}
