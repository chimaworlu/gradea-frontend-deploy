import type { Ref } from "react";
import { getContent } from "../../../lib/content";
import type { heroFrame } from "../../../lib/marketing/general";
import { SampleBars, SampleRing } from "./SampleScore";
import styles from "./GeneralHero.module.css";

const { sample } = getContent("marketing/general-analysis");

/** The navy sample score card (G2 hero, G11 section 02), at one point of its sequence. */
export function ScoreCard({
  ref,
  frame,
  waiting,
}: {
  ref?: Ref<HTMLDivElement>;
  frame: ReturnType<typeof heroFrame>;
  waiting: boolean;
}) {
  return (
    <div ref={ref} className={styles.card}>
      <div className={styles.cardHead}>
        <p className={styles.cardLabel}>{sample.label}</p>
        <p className={styles.cardNote}>{sample.note}</p>
      </div>
      <div className={styles.cardBody} data-reveal={waiting ? "waiting" : "shown"}>
        <div className={styles.grade}>
          <SampleRing score={frame.score} track={frame.track} />
          <div className={styles.status} data-shown={frame.statusShown}>
            <p className={styles.statusTitle}>{sample.status}</p>
            <p className={styles.statusLine}>{sample.detail}</p>
          </div>
        </div>
        <SampleBars values={frame.bars} />
      </div>
    </div>
  );
}
