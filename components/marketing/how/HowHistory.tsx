"use client";

import { useRef } from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { HISTORY_MS, historyFrame } from "../../../lib/marketing/how-it-works";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import motion from "../motion.module.css";
import { HowSection } from "./HowSection";
import { ShownButton } from "./ShownButton";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").history;

/** G11 08: three sample sessions, newest first. Re-score is a picture, not live. */
export function HowHistory() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, HISTORY_MS);
  return (
    <HowSection text={text} panelSide="left" wide>
      <div ref={panel} className={styles.white}>
        <div className={styles.panelHead}>
          <p className={styles.panelLabel}>{text.label}</p>
          <p className={styles.panelNote}>{text.note}</p>
        </div>
        <ul
          key={stage}
          className={`${styles.sessions} ${styles.live}`}
          data-reveal={waiting ? "waiting" : "shown"}
        >
          {historyFrame(ms).map((session, index) => (
            <li key={session.date} className={styles.session} data-shown={session.shown}>
              <span className={styles.date}>{session.date}</span>
              <span className={styles.score}>
                {/* Screen readers get the real score, whatever the picture is counting. */}
                <span className={motion.visuallyHidden}>{text.sessions[index]?.score}</span>
                <span aria-hidden="true">{session.score}</span>
              </span>
              <span className={styles.up} data-shown={session.changeShown}>
                {session.change === undefined
                  ? null
                  : fillPlaceholders(text.change, { points: session.change })}
              </span>
            </li>
          ))}
        </ul>
        <div className={styles.buttons}>
          <ShownButton>{text.reScore}</ShownButton>
        </div>
      </div>
    </HowSection>
  );
}
