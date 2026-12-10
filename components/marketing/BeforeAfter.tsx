import type { Ref } from "react";
import { FINISHED } from "../../lib/marketing/sequence";
import { FieldIcon } from "../icons/FieldIcon";
import { TypedText } from "./Typing";
import styles from "./general/GeneralFixed.module.css";

export interface BeforeAfterExample {
  name: string;
  before: string;
  reason: string;
  after: string;
  note: string;
}

/** What one row shows at a point in its sequence. */
export interface BeforeAfterFrame {
  nameShown: boolean;
  beforeShown: boolean;
  /** How long the Before line has been typing; left out where it does not type. */
  beforeTypedMs?: number;
  reasonShown?: boolean;
  arrowShown: boolean;
  afterShown: boolean;
  typedMs: number;
  noteShown: boolean;
}

/** Before and After rows (G2 "From flagged to fixed", G3 "From generic to tailored"). */
export function BeforeAfter({
  ref,
  labels,
  examples,
  frames,
  waiting,
}: {
  ref: Ref<HTMLUListElement>;
  labels: { before: string; after: string };
  examples: readonly BeforeAfterExample[];
  frames: readonly BeforeAfterFrame[];
  waiting: boolean;
}) {
  return (
    <ul ref={ref} className={styles.rows} data-reveal={waiting ? "waiting" : "shown"}>
      {examples.map((example, index) => {
        const row = frames[index];
        return (
          <li key={example.name}>
            <h3 className={styles.name} data-shown={row?.nameShown}>
              {example.name}
            </h3>
            <div className={styles.pair}>
              <div className={styles.block} data-kind="before" data-shown={row?.beforeShown}>
                <p className={styles.label}>{labels.before}</p>
                <p className={styles.line}>
                  <TypedText text={example.before} typedMs={row?.beforeTypedMs ?? FINISHED} />
                </p>
                <p className={styles.note} data-shown={row?.reasonShown ?? true}>
                  {example.reason}
                </p>
              </div>
              <span className={styles.arrow} data-shown={row?.arrowShown}>
                <FieldIcon name="arrowRight" className={styles.arrowIcon} />
              </span>
              <div className={styles.block} data-kind="after" data-shown={row?.afterShown}>
                <p className={styles.label}>
                  <FieldIcon name="check" className={styles.check} />
                  {labels.after}
                </p>
                <p className={styles.line}>
                  <TypedText text={example.after} typedMs={row?.typedMs ?? FINISHED} />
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
  );
}
