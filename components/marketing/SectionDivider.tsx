import styles from "./marketing.module.css";

/**
 * A hairline between two marketing sections, the width of the content column, so it meets the
 * frame lines at its ends. Decorative, so hidden from screen readers.
 */
export function SectionDivider() {
  return <hr className={styles.divider} aria-hidden="true" />;
}
