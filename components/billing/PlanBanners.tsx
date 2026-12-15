"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { getContent } from "../../lib/content";
import type { EndingBanner } from "../../lib/plan-banners";
import { FieldIcon } from "../icons/FieldIcon";
import popup from "./account.module.css";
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
 * E9 Renewal problem, dollar plans only (billing notes E9, wording unchanged). The page shows it
 * only when the server says a renewal charge failed. "Fix payment method" opens the Update card
 * popup; its Continue stays switched off until Bachs confirms how a saved card is changed (the
 * server's update-card answers billing_not_available for now).
 */
export function RenewalProblemBanner() {
  const text = getContent("app/plan-banners").renewal;
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  return (
    <>
      <div className={styles.banner} data-banner="renewal" role="status">
        <FieldIcon name="alert" />
        <div className={styles.text}>
          <p className={styles.title}>{text.title}</p>
          <p className={styles.body}>{text.body}</p>
        </div>
        <button
          ref={opener}
          type="button"
          className={`${shared.primary} ${styles.action}`}
          onClick={() => {
            setOpen(true);
          }}
        >
          {text.action}
        </button>
      </div>
      {open ? (
        <UpdateCardPopup
          onClose={() => {
            setOpen(false);
            opener.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** E9 Update card popup. Continue is switched off until the update-card flow exists. */
export function UpdateCardPopup({ onClose }: { onClose: () => void }) {
  const text = getContent("app/plan-banners").renewal.popup;
  const cancel = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    cancel.current?.focus();
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onClose();
    }
    // The only control that can take focus is Cancel, so Tab stays on it.
    if (event.key === "Tab") {
      event.preventDefault();
      cancel.current?.focus();
    }
  }

  return (
    <div
      className={popup.scrim}
      onKeyDown={onKeyDown}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className={popup.popup}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-card-title"
        aria-describedby="update-card-body"
      >
        <h2 id="update-card-title" className={popup.popupTitle}>
          {text.heading}
        </h2>
        <p id="update-card-body" className={popup.popupBody}>
          {text.body}
        </p>
        <div className={popup.popupActions}>
          <button ref={cancel} type="button" className={popup.quiet} onClick={onClose}>
            {text.cancel}
          </button>
          <button type="button" className={shared.waiting} disabled>
            {text.continue}
          </button>
        </div>
      </div>
    </div>
  );
}
