"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { ATS_VIEW_MS, atsViewFrame } from "../../../lib/marketing/how-it-works";
import { FINISHED } from "../../../lib/marketing/sequence";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { AtsReadout } from "../AtsReadout";
import motion from "../motion.module.css";
import { HowSection } from "./HowSection";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").ats;
const { description } = getContent("marketing/home").ats;

/**
 * G11 03: the homepage's ATS readout without the CV page, with its own fields and chips, so the two
 * never disagree. The finished readout is drawn unseen underneath to hold the panel's size while
 * the rows and chips come in. Screen readers get the homepage's sentence.
 */
export function HowAts() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, ATS_VIEW_MS);
  return (
    <HowSection text={text} wide>
      <div ref={panel} className={styles.navy}>
        <p className={motion.visuallyHidden}>{description}</p>
        <div className={styles.stack} aria-hidden="true">
          <div className={styles.size}>
            <AtsReadout {...atsViewFrame(FINISHED)} reduced />
          </div>
          <div key={stage} className={styles.live} data-reveal={waiting ? "waiting" : "shown"}>
            <AtsReadout {...atsViewFrame(ms)} reduced={false} />
          </div>
        </div>
      </div>
    </HowSection>
  );
}
