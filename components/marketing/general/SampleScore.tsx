import type { CSSProperties } from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import motion from "../motion.module.css";
import styles from "./SampleScore.module.css";

const { sample } = getContent("marketing/general-analysis");

/** "41 out of 100", for screen readers: the finished score, whatever the picture is counting. */
export function ScoreForReaders({ score }: { score: number }) {
  return <span className={motion.visuallyHidden}>{fillPlaceholders(sample.outOf, { score })}</span>;
}

/**
 * The sample grade's ring on navy: `track` is how much of the track is drawn, 0 to 1, and `final`
 * the score it counts to.
 */
export function SampleRing({
  score,
  track = 1,
  final = sample.score,
}: {
  score: number;
  track?: number;
  final?: number;
}) {
  return (
    <div className={styles.ring}>
      <ScoreForReaders score={final} />
      <svg viewBox="0 0 100 100" className={styles.ringSvg} aria-hidden="true">
        <circle
          className={styles.ringTrack}
          cx="50"
          cy="50"
          r="46"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - track * 100}
        />
        <circle
          className={styles.ringArc}
          cx="50"
          cy="50"
          r="46"
          pathLength={100}
          strokeDasharray="100"
          strokeDashoffset={100 - score}
        />
      </svg>
      <span className={styles.ringNumber} aria-hidden="true">
        {score}
      </span>
    </div>
  );
}

/** The four categories on navy, at the values given; the lowest is amber. */
export function SampleBars({ values }: { values: readonly number[] }) {
  return (
    <ul className={styles.bars}>
      {sample.categories.map((category, index) => {
        const value = values[index] ?? category.score;
        const fill: CSSProperties & Record<"--bar", string> = { "--bar": `${value}%` };
        return (
          <li key={category.key} className={styles.bar} data-lowest={category.lowest}>
            <span className={styles.barName}>{category.name}</span>
            <ScoreForReaders score={category.score} />
            <span className={styles.barValue} aria-hidden="true">
              {value}
            </span>
            <span className={styles.barTrack} aria-hidden="true">
              <span className={styles.barFill} style={fill} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}
