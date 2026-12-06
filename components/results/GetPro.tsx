"use client";

import { useLayoutEffect, useState, type CSSProperties } from "react";
import { getContent } from "../../lib/content";
import type { AutoFixPlan } from "../../lib/scan/autofix";
import appStyles from "../app/AppTopBar.module.css";
import { FieldIcon } from "../icons/FieldIcon";
import autofixStyles from "./autofix.module.css";
import styles from "./get-pro.module.css";
import { Popup } from "./MagicWrite";
import rescoreStyles from "./rescore.module.css";

/**
 * The top bar's navy Get PRO, after Re-score (B7 frames). Free only: PRO and signed-out visitors
 * never see it. Saved copies from History use their own top bar, without it.
 */
export function TopBarGetPro({
  plan,
  open,
  onOpen,
}: {
  plan: AutoFixPlan;
  open: boolean;
  onOpen: (opener: HTMLButtonElement) => void;
}) {
  if (plan !== "free") return null;
  return (
    <button
      type="button"
      className={`${appStyles.scanCv} ${rescoreStyles.getPro}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      data-get-pro="top-bar"
      onClick={(event) => onOpen(event.currentTarget)}
    >
      {getContent("app/rescore").topBar.getPro}
    </button>
  );
}

/** Where B7 hangs: under the anchor's bottom edge, lined up with its right edge. */
/** All B7 reads from its anchor: where it is on the page. */
type Anchor = { getBoundingClientRect: () => Pick<DOMRect, "bottom" | "right"> };

type Place = CSSProperties & Record<"--get-pro-top" | "--get-pro-right", string>;

export function placeUnder(anchor: Anchor): Place {
  const box = anchor.getBoundingClientRect();
  // Measured on the page, so these are the browser's own lengths, not design values.
  return {
    "--get-pro-top": `${box.bottom}px`,
    "--get-pro-right": `${document.documentElement.clientWidth - box.right}px`,
  };
}

/**
 * B7 Get PRO (Build Plan Phase 6): what PRO adds, for a Free user, opened from the top bar's Get
 * PRO, a locked AutoFix button, the used trial card's "See PRO plans", C9's "Unlock with PRO" and
 * the Dashboard's Get PRO buttons. Information only.
 *
 * With an anchor (the top bar's Get PRO) it hangs under it on desktop as a popover, as in the B7
 * frames, and a press outside closes it. Without one, and on phones and tablets, it is centred.
 *
 * The design's price rows (Day Pass, Weekly) and launch offer box are not drawn: prices come in
 * the visitor's own currency from the plans endpoint and the offer line from the real
 * redemption counter, both Phase 7 billing (Build Plan Phase 7), and a price or a counter is
 * never typed into the page (content-and-copy section 3). "See PRO plans" stays off until the
 * plan picker exists, like the other Get PRO buttons.
 */
export function GetProPopup({ onClose, anchor }: { onClose: () => void; anchor?: Anchor }) {
  const text = getContent("app/get-pro").popover;
  const [place, setPlace] = useState<Place | undefined>(undefined);

  useLayoutEffect(() => {
    if (anchor === undefined) return;
    const measure = () => setPlace(placeUnder(anchor));
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [anchor]);

  return (
    <Popup
      labelledBy="get-pro-title"
      onClose={onClose}
      focusKey="get-pro"
      className={styles.popup}
      scrimClassName={anchor === undefined ? "" : styles.anchored}
      scrimStyle={place}
      onScrimPress={anchor === undefined ? undefined : onClose}
    >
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
