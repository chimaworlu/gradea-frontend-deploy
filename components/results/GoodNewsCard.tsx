import { FieldIcon } from "../icons/FieldIcon";
import styles from "./results.module.css";

/**
 * F9 good news on the results pages: one soft tint card with no outline, a quiet check, a short
 * title and one plain line. The check is navy, except green for a General category with no
 * issues, as green only means strong or passed (design-system-rules section 2). Never red or
 * amber, and nothing to press.
 */
export function GoodNewsCard({
  title,
  body,
  tone = "navy",
  className = "",
}: {
  title: string;
  body: string;
  tone?: "navy" | "green";
  /** Extra space above, where the card follows body text rather than a heading. */
  className?: string;
}) {
  return (
    <div className={`${styles.goodNews} ${className}`} data-good-news={tone}>
      <span className={styles.goodNewsIcon} data-tone={tone}>
        <FieldIcon name="circleCheck" />
      </span>
      <p className={styles.goodNewsTitle}>{title}</p>
      <p className={styles.goodNewsBody}>{body}</p>
    </div>
  );
}
