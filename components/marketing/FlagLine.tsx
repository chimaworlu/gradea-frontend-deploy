import styles from "./general/GeneralReport.module.css";
import { TypedText } from "./Typing";

/** One flagged line on navy (G2 report, G3 match, G11 section 04): its tag, the line, the reason. */
export function FlagLine({
  tag,
  text,
  reason,
  frame,
}: {
  tag: string;
  text: string;
  reason: string;
  frame: { typedMs: number; reasonShown: boolean } | undefined;
}) {
  return (
    <li className={styles.flag}>
      <p className={styles.tag}>{tag}</p>
      <p className={styles.flagLine}>
        <TypedText text={text} typedMs={frame?.typedMs ?? 0} />
      </p>
      <p className={styles.reason} data-shown={frame?.reasonShown}>
        {reason}
      </p>
    </li>
  );
}
