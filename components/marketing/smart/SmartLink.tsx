"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { LINK_MS, linkFrame } from "../../../lib/marketing/smart-target";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { JobPlatforms } from "../JobPlatforms";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import { TypedText } from "../Typing";
import styles from "./SmartLink.module.css";

const { link: text } = getContent("marketing/smart-target");

/** Each keyword's place among all of them, in reading order: the order their tints come in. */
let place = 0;
const LINES = text.lines.map((line) =>
  line.map((part) => ({ ...part, place: part.keyword === "" ? -1 : place++ })),
);

/**
 * G3 Paste a link, skip the copying: a picture of a job link, an arrow, the job it loads, then
 * the platforms we read (G3 notes). Plays once when about half visible: the link types, the job
 * card slides in from the right, its lines fade in, its keywords are tinted one by one (green
 * found, amber missing, as in the hero). Reduced motion shows it finished. The link and the job
 * are made up.
 */
export function SmartLink() {
  const box = useRef<HTMLDivElement>(null);
  const { ms, waiting } = useSequence(box, LINK_MS);
  const frame = linkFrame(ms);

  return (
    <MarketingSection title={text.title} line={text.line}>
      <div ref={box} className={styles.box} data-reveal={waiting ? "waiting" : "shown"}>
        <div className={styles.flow}>
          <div className={styles.card}>
            <p className={styles.fieldLabel}>{text.fieldLabel}</p>
            <p className={styles.field}>
              <FieldIcon name="link" className={styles.fieldIcon} />
              <span className={styles.fieldText}>
                {frame.typedMs < 0 ? (
                  <span className={styles.placeholder} aria-hidden="true">
                    {text.placeholder}
                  </span>
                ) : null}
                <TypedText text={text.url} typedMs={frame.typedMs} />
              </span>
            </p>
            <p className={styles.helper} data-shown={frame.helperShown}>
              {text.helper}
            </p>
          </div>

          <span className={styles.arrow} data-shown={frame.arrowShown}>
            <FieldIcon name="arrowRight" className={styles.arrowIcon} />
          </span>

          <div className={`${styles.card} ${styles.job}`} data-shown={frame.jobShown}>
            <p className={styles.loaded}>{text.loaded}</p>
            <h3 className={styles.jobTitle}>{text.job}</h3>
            <p className={styles.company}>{text.company}</p>
            <ul className={styles.lines}>
              {LINES.map((line, index) => (
                <li key={index} className={styles.line} data-shown={index < frame.lines}>
                  {line.map((part) =>
                    part.keyword === "" ? (
                      part.text
                    ) : (
                      <span
                        key={part.text}
                        className={styles.keyword}
                        data-kind={part.keyword}
                        data-tinted={part.place < frame.tints}
                      >
                        {part.text}
                        <span className={motion.visuallyHidden}>
                          {" "}
                          {part.keyword === "found" ? text.keywords.found : text.keywords.missing}
                        </span>
                      </span>
                    ),
                  )}
                </li>
              ))}
            </ul>
            <p className={styles.caption} data-shown={frame.captionShown}>
              {text.caption}
            </p>
          </div>
        </div>

        <div className={styles.platforms} data-shown={frame.logosShown}>
          <JobPlatforms />
        </div>
      </div>
    </MarketingSection>
  );
}
