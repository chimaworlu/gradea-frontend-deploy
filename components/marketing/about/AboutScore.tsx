"use client";

import { useRef, type CSSProperties } from "react";
import { ABOUT_TEXT_STAGGER_MS } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { SCORE_MS, scoreFrame } from "../../../lib/marketing/about";
import { usePanelSequence } from "../../../lib/marketing/use-panel-sequence";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { score: text } = getContent("marketing/about");

function item(index: number, className: string | undefined) {
  const props = revealItemProps(index, { effect: "fade", staggerMs: ABOUT_TEXT_STAGGER_MS });
  return { ...props, className: `${props.className} ${className ?? ""}` };
}

/** One row of the panel: its name, its number counting, its bar growing, and its question. */
function ScoreRow({
  row,
  frame,
}: {
  row: { name: string; score: number; tone: string; question: string };
  frame: { shown: boolean; value: number } | undefined;
}) {
  const bar: CSSProperties & Record<"--bar", string> = { "--bar": `${frame?.value ?? 0}%` };
  return (
    <li className={styles.scoreRow} data-tone={row.tone} data-shown={frame?.shown}>
      <span className={styles.scoreName}>{row.name}</span>
      <span className={motion.visuallyHidden}>
        {fillPlaceholders(text.outOf, { score: row.score })}
      </span>
      <span className={styles.scoreValue} aria-hidden="true">
        {frame?.value}
      </span>
      <span className={styles.scoreTrack} aria-hidden="true">
        <span className={styles.scoreFill} style={bar} />
      </span>
      <span className={styles.scoreQuestion}>{row.question}</span>
    </li>
  );
}

/**
 * G8 How we score: the text fades in, then in the dark panel the rows appear top to bottom, each
 * bar growing from the left as its number counts; the Smart Target label and the Job relevancy row
 * come last. The names are the General page's (G8 notes); the job sample is 64 on purpose.
 */
export function AboutScore() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, stage } = usePanelSequence(panel, SCORE_MS);
  const frame = scoreFrame(ms);
  return (
    <MarketingSection label={text.title}>
      <div className={styles.score}>
        <RevealGroup className={styles.scoreText}>
          <h2 {...item(0, styles.scoreTitle)}>{text.title}</h2>
          <p {...item(1, styles.scoreLine)}>{text.line}</p>
          <p {...item(2, styles.scoreLevel)}>{text.level}</p>
          <p {...item(3, styles.scoreLine)}>{text.smartTarget}</p>
        </RevealGroup>
        <div ref={panel} className={styles.scorePanel}>
          <div key={stage} data-reveal={waiting ? "waiting" : "shown"} className={styles.scoreBody}>
            <ul className={styles.scoreRows}>
              {text.rows.map((row, index) => (
                <ScoreRow key={row.name} row={row} frame={frame.rows[index]} />
              ))}
            </ul>
            <p className={styles.jobLabel} data-shown={frame.jobLabelShown}>
              {text.jobLabel}
            </p>
            <ul className={styles.scoreRows}>
              <ScoreRow row={text.job} frame={frame.job} />
            </ul>
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}
