import type { ReactNode } from "react";
import styles from "./HowPanels.module.css";

/**
 * A picture of a button in a G11 panel: it does nothing, so it is not a button, takes no focus and
 * is hidden from screen readers (G11 notes, "shown, not live").
 */
export function ShownButton({
  children,
  primary = false,
  highlight = false,
}: {
  children: ReactNode;
  primary?: boolean;
  highlight?: boolean;
}) {
  return (
    <span
      className={styles.button}
      data-primary={primary}
      data-highlight={highlight}
      aria-hidden="true"
    >
      {children}
    </span>
  );
}
