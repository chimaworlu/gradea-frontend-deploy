"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { MAGIC_WRITE_MS, magicWriteFrame } from "../../../lib/marketing/how-it-works";
import { FINISHED } from "../../../lib/marketing/sequence";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { ChangeArrow, ChangeBlock } from "../BeforeAfter";
import { TypedText } from "../Typing";
import { HowSection } from "./HowSection";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").magicWrite;

/** G11 07: three facts and the bullet made from them, and from nothing else. */
export function HowMagicWrite() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, MAGIC_WRITE_MS);
  const frame = magicWriteFrame(ms);
  return (
    <HowSection text={text} wide>
      <div ref={panel} className={styles.white}>
        <div className={styles.panelHead}>
          <p className={styles.panelLabel}>{text.label}</p>
          <p className={styles.panelNote}>{text.note}</p>
        </div>
        <div
          key={stage}
          className={`${styles.change} ${styles.live}`}
          data-reveal={waiting ? "waiting" : "shown"}
        >
          <dl className={styles.facts}>
            {text.facts.map((fact, index) => (
              <div key={fact.question}>
                <dt className={styles.question}>{fact.question}</dt>
                <dd className={styles.answer}>
                  <TypedText text={fact.answer} typedMs={frame.factsTypedMs[index] ?? FINISHED} />
                </dd>
              </div>
            ))}
          </dl>
          <ChangeArrow down shown={frame.arrowShown} />
          <ChangeBlock
            kind="after"
            compact
            {...text.bullet}
            shown={frame.bulletShown}
            typedMs={frame.bulletTypedMs}
          />
        </div>
      </div>
    </HowSection>
  );
}
