"use client";

import { useRef } from "react";
import { getContent } from "../../../lib/content";
import { FIXED_MS, fixedFrame } from "../../../lib/marketing/general";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { TypedText } from "../Typing";
import styles from "./GeneralFixed.module.css";

const { fixed: text } = getContent("marketing/general-analysis");

/**
 * G2 From flagged to fixed: three Before and After rows (G2 notes). The After notes say where the
 * facts came from: AutoFix never invents experience. Plays once when about half visible, the rows
 * 500ms apart: name, Before, arrow, After with its line typing, note. Reduced motion shows it
 * finished.
 */
export function GeneralFixed() {
  const list = useRef<HTMLUListElement>(null);
  const { ms, waiting } = useSequence(list, FIXED_MS);
  const rows = fixedFrame(ms);

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <ul ref={list} className={styles.rows} data-reveal={waiting ? "waiting" : "shown"}>
        {text.examples.map((example, index) => {
          const row = rows[index];
          return (
            <li key={example.category}>
              <h3 className={styles.name} data-shown={row?.nameShown}>
                {example.category}
              </h3>
              <div className={styles.pair}>
                <div className={styles.block} data-kind="before" data-shown={row?.beforeShown}>
                  <p className={styles.label}>{text.before}</p>
                  <p className={styles.line}>{example.before}</p>
                  <p className={styles.note}>{example.reason}</p>
                </div>
                <span className={styles.arrow} data-shown={row?.arrowShown}>
                  <FieldIcon name="arrowRight" className={styles.arrowIcon} />
                </span>
                <div className={styles.block} data-kind="after" data-shown={row?.afterShown}>
                  <p className={styles.label}>
                    <FieldIcon name="check" className={styles.check} />
                    {text.after}
                  </p>
                  <p className={styles.line}>
                    <TypedText text={example.after} typedMs={row?.typedMs ?? 0} />
                  </p>
                  <p className={styles.note} data-shown={row?.noteShown}>
                    {example.note}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </MarketingSection>
  );
}
