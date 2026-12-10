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

/** One tinted block: a flagged line (amber) or an improved one (green), which may type itself. */
export function ChangeBlock({
  kind,
  label,
  text,
  typedMs = FINISHED,
  shown = true,
  compact = false,
  note,
}: {
  kind: "before" | "after";
  label: string;
  text: string;
  typedMs?: number;
  shown?: boolean;
  /** 16 inside at every width, for a block in a narrow panel. */
  compact?: boolean;
  note?: { text: string; shown: boolean };
}) {
  return (
    <div className={styles.block} data-kind={kind} data-compact={compact} data-shown={shown}>
      <p className={styles.label}>
        {kind === "after" ? <FieldIcon name="check" className={styles.check} /> : null}
        {label}
      </p>
      <p className={styles.line}>
        <TypedText text={text} typedMs={typedMs} />
      </p>
      {note === undefined ? null : (
        <p className={styles.note} data-shown={note.shown}>
          {note.text}
        </p>
      )}
    </div>
  );
}

/** The arrow between two blocks: across from 768, or always down with `down`. */
export function ChangeArrow({ shown = true, down = false }: { shown?: boolean; down?: boolean }) {
  return (
    <span className={styles.arrow} data-down={down} data-shown={shown}>
      <FieldIcon name="arrowRight" className={styles.arrowIcon} />
    </span>
  );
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
              <ChangeBlock
                kind="before"
                label={labels.before}
                text={example.before}
                typedMs={row?.beforeTypedMs}
                shown={row?.beforeShown}
                note={{ text: example.reason, shown: row?.reasonShown ?? true }}
              />
              <ChangeArrow shown={row?.arrowShown} />
              <ChangeBlock
                kind="after"
                label={labels.after}
                text={example.after}
                typedMs={row?.typedMs}
                shown={row?.afterShown}
                note={{ text: example.note, shown: row?.noteShown ?? true }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}
