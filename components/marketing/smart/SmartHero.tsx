"use client";

import { useRef, useState } from "react";
import { getContent } from "../../../lib/content";
import { SMART_HERO_MS, smartHeroFrame } from "../../../lib/marketing/smart-target";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { useSequence } from "../../../lib/marketing/use-sequence";
import layout from "../general/GeneralHero.module.css";
import { JobComposer } from "../JobComposer";
import { MarketingSection } from "../MarketingShell";
import { MatchCard } from "./MatchCard";
import styles from "./SmartHero.module.css";

const { hero: text } = getContent("marketing/smart-target");

/**
 * G3 Hero: the title and the homepage's Job-specific composer on the left, the sample match card
 * on the right (G3 notes, "Hero"). On load, once, two things play at the same time. The card's ring
 * fills to 71 and its keywords come in, in about 2 seconds; its text is there from the first paint,
 * so it never looks empty. In the composer a short sample job types in, the picture's pointer picks
 * From a link and a sample link types in. The samples are placeholders, so the fields are always
 * empty. Using the composer stops it: the fields go back to their own placeholders and the card is
 * finished. The tabs never touch the card.
 * Reduced motion: no demo, the card finished, the tabs work by click.
 */
export function SmartHero() {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { ms, waiting, finish } = useSequence(box, SMART_HERO_MS, { onLoad: true });
  const [used, setUsed] = useState(false);
  const frame = smartHeroFrame(ms);
  const demo = used || reduced || waiting ? null : frame.composer;
  const reveal = waiting ? "waiting" : "shown";

  function stopDemo() {
    setUsed(true);
    finish();
  }

  return (
    <MarketingSection label={text.title}>
      <div ref={box} className={layout.layout}>
        <div className={layout.intro}>
          <p className={layout.eyebrow}>{text.eyebrow}</p>
          <h1 className={layout.title}>{text.title}</h1>
          <p className={layout.line}>{text.line}</p>
          <div className={`${layout.upload} ${styles.composer}`} data-reveal={reveal}>
            <JobComposer demo={demo} onUse={stopDemo} />
          </div>
          <p className={layout.reassurance}>{text.reassurance}</p>
        </div>

        <MatchCard frame={frame} waiting={waiting} />
      </div>
    </MarketingSection>
  );
}
