"use client";

import { useRef, type ReactNode } from "react";
import { getContent } from "../../../lib/content";
import { SHOWS_MS, showsFrame } from "../../../lib/marketing/smart-target";
import { useSequence } from "../../../lib/marketing/use-sequence";
import report from "../general/GeneralReport.module.css";
import { SampleRing } from "../general/SampleScore";
import { FlagLine } from "../FlagLine";
import { MarketingSection } from "../MarketingShell";
import { MatchKeywords } from "./MatchKeywords";
import styles from "./SmartShows.module.css";

const { shows: text, match } = getContent("marketing/smart-target");
const REGIONS = ["score", "keywords", "lines"] as const;
type Region = (typeof REGIONS)[number];

/**
 * G3 What your match shows: the General page's report panel for a job match (G3 notes). Plays once
 * when about half visible: badge 1 and the ring to 71, badge 2 and the keywords, badge 3 and the
 * lines typing with their reasons. Nothing to click. Reduced motion shows it finished.
 */
export function SmartShows() {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting } = useSequence(panel, SHOWS_MS);
  const frame = showsFrame(ms);

  const region = (key: Region, children: ReactNode) => (
    <div
      className={styles.region}
      data-region={key}
      data-shown={frame.badges[key]}
      data-reveal={waiting ? "waiting" : "shown"}
    >
      <div className={`${report.callout} ${styles.callout}`}>
        <span className={report.badge} aria-hidden="true">
          {REGIONS.indexOf(key) + 1}
        </span>
        <div>
          <h3 className={report.name}>{text.regions[key].name}</h3>
          <p className={report.line}>{text.regions[key].line}</p>
        </div>
      </div>
      <div className={report.body}>{children}</div>
    </div>
  );

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <div ref={panel} className={report.panel}>
        <div className={report.left}>
          {region(
            "score",
            <div className={report.grade}>
              <SampleRing score={frame.score} track={frame.track} final={match.score} />
              <p className={report.status}>{match.status}</p>
            </div>,
          )}
          {region("keywords", <MatchKeywords found={frame.found} missing={frame.missing} />)}
        </div>
        {region(
          "lines",
          <ul className={report.flags}>
            {text.lines.map((line, index) => (
              <FlagLine key={line.tag} {...line} frame={frame.lines[index]} />
            ))}
          </ul>,
        )}
      </div>
    </MarketingSection>
  );
}
