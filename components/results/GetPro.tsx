"use client";

import { getContent } from "../../lib/content";
import { FieldIcon } from "../icons/FieldIcon";
import autofixStyles from "./autofix.module.css";
import styles from "./get-pro.module.css";
import { Popup } from "./MagicWrite";

/**
 * B7 Get PRO (Build Plan Phase 6): what PRO adds, for a Free user, opened from a locked AutoFix
 * button, the used trial card's "See PRO plans" and C9's "Unlock with PRO". Information only.
 *
 * The design's price rows (Day Pass, Weekly) and launch offer box are not drawn: prices come in
 * the visitor's own currency from the plans endpoint and the offer line from the real
 * redemption counter, both Phase 7 billing (Build Plan Phase 7), and a price or a counter is
 * never typed into the page (content-and-copy section 3). "See PRO plans" stays off until the
 * plan picker exists, like the other Get PRO buttons.
 */
export function GetProPopup({ onClose }: { onClose: () => void }) {
  const text = getContent("app/get-pro").popover;
  return (
    <Popup labelledBy="get-pro-title" onClose={onClose} focusKey="get-pro" className={styles.popup}>
      <h2 id="get-pro-title" className={`${autofixStyles.title} ${styles.title}`}>
        {text.title}
      </h2>
      <ul className={styles.benefits}>
        {text.benefits.map((benefit) => (
          <li key={benefit} className={styles.benefit}>
            <span className={styles.check}>
              <FieldIcon name="check" />
            </span>
            {benefit}
          </li>
        ))}
      </ul>
      {/* Off until billing exists (Build Plan Phase 7): it leads nowhere yet. */}
      <button type="button" className={styles.seePlans} disabled>
        {text.seePlans}
      </button>
    </Popup>
  );
}
