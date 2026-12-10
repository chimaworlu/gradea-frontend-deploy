"use client";

import { useRef, useState, type ReactNode } from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import {
  REPORT_MS,
  REPORT_REGIONS,
  reportFrame,
  type ReportRegion,
} from "../../../lib/marketing/general";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { MarketingSection } from "../MarketingShell";
import { TypedText } from "../Typing";
import { SampleBars, SampleRing } from "./SampleScore";
import styles from "./GeneralReport.module.css";

const { report: text, sample, fixed } = getContent("marketing/general-analysis");

/**
 * G2 What your report shows: one navy panel with three numbered regions (G2 notes). Plays once
 * when about half visible: the grade lights up and counts, then the scores, then the flagged lines
 * type themselves, and everything returns to full brightness. A badge stops that and lights its
 * own region; the same badge again lights them all. Reduced motion shows it finished.
 */
export function GeneralReport() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, finish } = useSequence(panel, REPORT_MS);
  const [picked, setPicked] = useState<ReportRegion | undefined>(undefined);
  const frame = reportFrame(ms);
  const lit = picked ?? (waiting ? undefined : frame.lit);

  function pick(region: ReportRegion) {
    finish();
    setPicked((now) => (now === region ? undefined : region));
  }

  const region = (key: ReportRegion, children: ReactNode) => (
    <div className={styles.region} data-region={key} data-lit={lit === undefined || lit === key}>
      <div className={styles.callout}>
        <button
          type="button"
          className={styles.badge}
          aria-pressed={picked === key}
          aria-label={fillPlaceholders(text.badge, { name: text.regions[key].name })}
          onClick={() => pick(key)}
        >
          {REPORT_REGIONS.indexOf(key) + 1}
        </button>
        <div>
          <h3 className={styles.name}>{text.regions[key].name}</h3>
          <p className={styles.line}>{text.regions[key].line}</p>
        </div>
      </div>
      <div className={styles.body} data-reveal={waiting ? "waiting" : "shown"}>
        {children}
      </div>
    </div>
  );

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <div ref={panel} className={styles.panel}>
        <div className={styles.left}>
          {region(
            "grade",
            <div className={styles.grade}>
              <SampleRing score={frame.score} />
              <p className={styles.status}>{sample.status}</p>
            </div>,
          )}
          {region("scores", <SampleBars values={frame.bars} />)}
        </div>
        {region(
          "lines",
          <ul className={styles.flags}>
            {fixed.examples.map((example, index) => {
              const line = frame.lines[index];
              return (
                <li key={example.category} className={styles.flag}>
                  <p className={styles.tag}>{example.category}</p>
                  <p className={styles.flagLine}>
                    <TypedText text={example.before} typedMs={line?.typedMs ?? 0} />
                  </p>
                  <p className={styles.reason} data-shown={line?.reasonShown}>
                    {example.reason}
                  </p>
                </li>
              );
            })}
          </ul>,
        )}
      </div>
    </MarketingSection>
  );
}
