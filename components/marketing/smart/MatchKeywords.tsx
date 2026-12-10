import { getContent } from "../../../lib/content";
import { FieldIcon } from "../../icons/FieldIcon";
import styles from "./MatchKeywords.module.css";

const { match: text } = getContent("marketing/smart-target");

/**
 * The sample match's keywords on navy, Found and Missing side by side (G3 hero card and panel).
 * `found` and `missing` are how many rows are showing. Each list has its own icon and heading, so
 * colour is never the only difference. `headingsStay` keeps the two headings there while the rows
 * are still to come, and `waiting` holds the rows until the sequence starts.
 */
export function MatchKeywords({
  found,
  missing,
  highlight = false,
  headingsStay = false,
  waiting = false,
}: {
  found: number;
  missing: number;
  highlight?: boolean;
  headingsStay?: boolean;
  waiting?: boolean;
}) {
  const shared = { headingsStay, waiting };
  return (
    <div className={styles.columns}>
      <Words kind="found" label={text.foundLabel} words={text.found} shown={found} {...shared} />
      <Words
        kind="missing"
        label={text.missingLabel}
        words={text.missing}
        shown={missing}
        highlight={highlight}
        {...shared}
      />
    </div>
  );
}

function Words({
  kind,
  label,
  words,
  shown,
  highlight = false,
  headingsStay,
  waiting,
}: {
  kind: "found" | "missing";
  label: string;
  words: readonly string[];
  shown: number;
  highlight?: boolean;
  headingsStay: boolean;
  waiting: boolean;
}) {
  return (
    <div className={styles.column} data-kind={kind} data-highlight={highlight}>
      <p className={styles.heading} data-shown={headingsStay || shown > 0}>
        {label} <span className={styles.count}>{words.length}</span>
      </p>
      <ul className={styles.list} data-reveal={waiting ? "waiting" : "shown"}>
        {words.map((word, index) => (
          <li key={word} className={styles.word} data-shown={index < shown}>
            <FieldIcon name={kind === "found" ? "check" : "minus"} className={styles.icon} />
            {word}
          </li>
        ))}
      </ul>
    </div>
  );
}
