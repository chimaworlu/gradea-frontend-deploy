"use client";

import Link from "next/link";
import { useState } from "react";
import { getContent } from "../../lib/content";
import type { EndingBanner } from "../../lib/plan-banners";
import { FieldIcon } from "../icons/FieldIcon";
import shared from "./billing.module.css";
import styles from "./banners.module.css";

/**
 * E8 Plan ending (billing notes E8, wording unchanged): a Day Pass in its last hour, the 24-hour
 * download-only grace, or saved results locked. The banner comes from endingBanner (the server's
 * plan and dates). Renew shows only when the page gives it somewhere to go (`renewHref`), so
 * placing the banner and linking it to the payment flow is the page's own step. The last-hour
 * warning can be closed; the others stay while they are true.
 */
export function PlanEndingBanner({
  banner,
  renewHref,
}: {
  banner: EndingBanner;
  renewHref?: string;
}) {
  const [closed, setClosed] = useState(false);
  if (closed) return null;
  return (
    <div className={styles.banner} data-banner={banner.kind} role="status">
      <FieldIcon name={banner.kind === "locked" ? "lock" : "clock"} />
      <div className={styles.text}>
        <p className={styles.title}>{banner.title}</p>
        <p className={styles.body}>{banner.body}</p>
      </div>
      {banner.kind !== "locked" && renewHref !== undefined ? (
        <Link className={`${shared.primary} ${styles.action}`} href={renewHref}>
          {banner.action}
        </Link>
      ) : null}
      {banner.kind === "ending" ? (
        <button
          type="button"
          className={styles.dismiss}
          aria-label={banner.dismiss}
          onClick={() => {
            setClosed(true);
          }}
        >
          <FieldIcon name="close" />
        </button>
      ) : null}
    </div>
  );
}

/**
 * E9 Renewal problem, dollar plans only (billing notes E9). The page shows it only when the server
 * says a renewal charge failed. There is no Update card at launch (the backend removed it), so the
 * banner has no button: Bachs emails the person a link to update their card (18 Dec).
 */
export function RenewalProblemBanner() {
  const text = getContent("app/plan-banners").renewal;
  return (
    <div className={styles.banner} data-banner="renewal" role="status">
      <FieldIcon name="alert" />
      <div className={styles.text}>
        <p className={styles.title}>{text.title}</p>
        <p className={styles.body}>{text.body}</p>
        <p className={styles.body}>{text.cardLink}</p>
      </div>
    </div>
  );
}
