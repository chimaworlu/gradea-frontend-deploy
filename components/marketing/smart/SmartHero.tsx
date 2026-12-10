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

        <div className={layout.card}>
          <div className={layout.cardHead}>
            <p className={layout.cardLabel}>{match.label}</p>
            <p className={layout.cardNote}>{match.note}</p>
          </div>
          <p className={styles.job}>{match.job}</p>
          <div className={layout.cardBody}>
            <div className={layout.grade}>
              {/* Not drawn until it has something to show: no bare 0 and no stray tick. */}
              <div className={styles.ring} data-reveal={frame.score === 0 ? "waiting" : reveal}>
                <SampleRing score={frame.score} track={frame.track} final={match.score} />
              </div>
              <div>
                <p className={layout.statusTitle}>{match.status}</p>
                <p className={layout.statusLine}>{match.detail}</p>
              </div>
            </div>
            <MatchKeywords
              found={frame.found}
              missing={frame.missing}
              highlight={frame.highlight}
              headingsStay
              waiting={waiting}
            />
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}
