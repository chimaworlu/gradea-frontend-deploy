"use client";

import { useRef } from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { HISTORY_MS, historyFrame } from "../../../lib/marketing/how-it-works";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { HowSection } from "./HowSection";
import { ShownButton } from "./ShownButton";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").history;

/** G11 08: three sample sessions, newest first. Re-score is a picture, not live. */
export function HowHistory() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting } = useSequence(panel, HISTORY_MS);
  return (
    <HowSection text={text} panelSide="left" wide>
      <div ref={panel} className={styles.white}>
        <div className={styles.panelHead}>
          <p className={styles.panelLabel}>{text.label}</p>
          <p className={styles.panelNote}>{text.note}</p>
        </div>
        <ul
          className={`${styles.sessions} ${styles.live}`}
          data-reveal={waiting ? "waiting" : "shown"}
        >
          {historyFrame(ms).map((session) => (
            <li key={session.date} className={styles.session} data-shown={session.shown}>
              <span className={styles.date}>{session.date}</span>
              <span className={styles.score}>{session.score}</span>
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
