"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { LINES_MS, flaggedFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { FlagLine } from "../FlagLine";
import report from "../general/GeneralReport.module.css";
import { HowSection } from "./HowSection";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").lines;

/**
 * G11 04: two flagged lines from the General page, then a locked one. The locked line is
 * placeholder text, never a real flagged line (G11 notes, section 04).
 */
export function HowLines() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, LINES_MS);
  const frame = flaggedFrame(ms);
  return (
    <HowSection text={text} panelSide="left" wide>
      <div ref={panel} className={styles.navy}>
        <ul
          key={stage}
          className={`${report.flags} ${styles.live}`}
          data-reveal={waiting ? "waiting" : "shown"}
        >
          {text.examples.map((example, index) => (
            <FlagLine key={example.tag} {...example} frame={frame.lines[index]} />
          ))}
          <li className={styles.locked}>
            <div
              className={`${report.flag} ${styles.placeholder}`}
              data-shown={frame.lockedShown}
              aria-hidden="true"
            >
              <p className={`${report.tag} ${styles.lockedTag}`}>{text.locked.tag}</p>
              <p className={report.flagLine}>{text.locked.text}</p>
              <p className={report.reason}>{text.locked.reason}</p>
            </div>
            <p className={styles.note} data-shown={frame.noteShown}>
              <FieldIcon name="lock" className={styles.icon} />
              {text.locked.note}
            </p>
          </li>
        </ul>
      </div>
    </HowSection>
  );
}
