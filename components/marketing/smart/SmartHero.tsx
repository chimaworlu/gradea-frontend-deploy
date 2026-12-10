"use client";

import { useRef, useState } from "react";
import { getContent } from "../../../lib/content";
import { SMART_HERO_MS, smartHeroFrame } from "../../../lib/marketing/smart-target";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { useSequence } from "../../../lib/marketing/use-sequence";
import layout from "../general/GeneralHero.module.css";
import { SampleRing } from "../general/SampleScore";
import { JobComposer } from "../JobComposer";
import { MarketingSection } from "../MarketingShell";
import { MatchKeywords } from "./MatchKeywords";
import styles from "./SmartHero.module.css";

const { hero: text, match } = getContent("marketing/smart-target");

/**
 * G3 Hero: the title and the homepage's Job-specific composer on the left, the sample match card
 * on the right (G3 notes, "Hero"). Plays once when about half visible: a sample job types in, the
 * picture's pointer picks From a link, a sample link types in, then the card's ring fills to 71
 * and its keywords come in. The samples are placeholders, so the fields are always empty. Using
 * the composer stops it: the fields go back to their own placeholders and the card is finished.
 * Reduced motion: no demo, the card finished, the tabs work by click.
 */
export function SmartHero() {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { ms, waiting, finish } = useSequence(box, SMART_HERO_MS);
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

        <div className={layout.card}>
          <div className={layout.cardHead}>
            <p className={layout.cardLabel}>{match.label}</p>
            <p className={layout.cardNote}>{match.note}</p>
          </div>
          <p className={styles.job}>{match.job}</p>
          {/* Empty until its turn, so no 0 waits there while the job types. */}
          <div className={layout.cardBody} data-reveal={frame.cardShown ? reveal : "waiting"}>
            <div className={layout.grade}>
              <SampleRing score={frame.score} track={frame.track} final={match.score} />
              <div className={layout.status} data-shown={frame.statusShown}>
                <p className={layout.statusTitle}>{match.status}</p>
                <p className={layout.statusLine}>{match.detail}</p>
              </div>
            </div>
            <MatchKeywords
              found={frame.found}
              missing={frame.missing}
              highlight={frame.highlight}
            />
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}
