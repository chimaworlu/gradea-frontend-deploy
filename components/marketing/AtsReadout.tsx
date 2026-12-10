import type { CSSProperties } from "react";
import { HOME_ATS_CHIP_STAGGER_MS, HOME_ATS_ROW_STAGGER_MS } from "../../lib/config";
import { fillPlaceholders, getContent } from "../../lib/content";
import { ATS_READ, ATS_TOTAL, type AtsFrame } from "../../lib/marketing/ats";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./home/HomeAts.module.css";

const text = getContent("marketing/home").ats;

type Delay = CSSProperties & Record<"--delay", string>;
const delay = (ms: number, reduced: boolean): Delay => ({ "--delay": reduced ? "0ms" : `${ms}ms` });

/**
 * What an ATS reads from the sample CV (G1 ATS section, G11 section 03): the status row, the score,
 * the parsed fields and, in state 4, the chips. `highlightLost` is G11's one soft highlight on
 * what was lost. A picture: the section around it says it in one sentence for screen readers.
 */
export function AtsReadout({
  frame,
  read,
  reduced,
  highlightLost = false,
}: {
  frame: AtsFrame;
  read: number;
  reduced: boolean;
  highlightLost?: boolean;
}) {
  const readout = text.readout;
  const fill: CSSProperties & Record<"--fill", number> = {
    "--fill": frame.result ? ATS_READ / ATS_TOTAL : 0,
  };
  // Each group's label, then its chips, come in one after another, counting on across groups.
  const starts = readout.chips.map((_, group) =>
    readout.chips.slice(0, group).reduce((count, previous) => count + previous.items.length + 1, 0),
  );
  return (
    <div className={styles.readout}>
      <div className={styles.status}>
        <span className={styles.thumb}>
          <span />
          <span />
          <span />
        </span>
        <span className={styles.statusText}>
          <span className={styles.statusTitle}>{readout.title}</span>
          <span className={styles.statusSubtitle}>{readout.subtitle[frame.subtitle]}</span>
        </span>
        <span className={styles.pill} data-pill={frame.pill}>
          {frame.pill === "scanning" ? (
            <FieldIcon name="loader" className={styles.spinner} />
          ) : null}
          {frame.pill === "issue" ? <span className={styles.dot} /> : null}
          {readout.pill[frame.pill]}
        </span>
      </div>

      <div className={styles.scoreBox} data-result={frame.result}>
        <p className={styles.score}>
          {fillPlaceholders(readout.score, { read, total: ATS_TOTAL })}
        </p>
        <div className={styles.track}>
          <div className={styles.fill} style={fill} />
        </div>
      </div>

      <p className={styles.parsedLabel}>{readout.parsedLabel}</p>
      {frame.rows === "none" ? (
        <p className={styles.waiting}>{readout.waiting}</p>
      ) : (
        <ul className={styles.rows}>
          {readout.fields.map((field, index) => {
            const rowState =
              frame.rows === "scanning" ? "scanning" : field.read ? "read" : "notRead";
            return (
              <li
                key={field.key}
                className={styles.row}
                data-row={rowState}
                style={delay(index * HOME_ATS_ROW_STAGGER_MS, reduced)}
              >
                {rowState === "scanning" ? (
                  <FieldIcon name="loader" className={styles.spinner} />
                ) : (
                  <FieldIcon
                    name={rowState === "read" ? "check" : "alert"}
                    className={styles.icon}
                  />
                )}
                <span className={styles.rowLabel}>{field.label}</span>
                <span className={styles.rowResult}>
                  {rowState === "scanning" ? readout.scanning : field.result}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {frame.result ? (
        <div className={styles.chipGroups}>
          {readout.chips.map((group, groupIndex) => (
            <div key={group.key} className={styles.chipGroup}>
              <p
                className={styles.chipLabel}
                style={delay((starts[groupIndex] ?? 0) * HOME_ATS_CHIP_STAGGER_MS, reduced)}
              >
                {group.label}
              </p>
              <ul className={styles.chips}>
                {group.items.map((item, itemIndex) => (
                  <li
                    key={item}
                    className={styles.chip}
                    data-tone={group.tone}
                    data-highlight={highlightLost && group.tone === "flagged"}
                    style={delay(
                      ((starts[groupIndex] ?? 0) + 1 + itemIndex) * HOME_ATS_CHIP_STAGGER_MS,
                      reduced,
                    )}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
