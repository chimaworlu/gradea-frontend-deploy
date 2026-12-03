"use client";

import { useId, useState } from "react";
import { getContent } from "../../lib/content";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./job-description-row.module.css";

/** Whether there is a job description to show: never an empty or blank one. */
export function hasJobDescription(text: string | null | undefined): text is string {
  return text !== null && text !== undefined && text.trim() !== "";
}

/**
 * The "Job description" row (C1 PRO, Job description open): closed at first, and opens in place
 * to show the job description saved with the scan. One component for every page that shows it
 * (C1 PRO now; Historical review and two Phase 5 empty states later), so it only takes the text.
 * Nothing at all when there is no text. Open or closed is not kept between visits.
 */
export function JobDescriptionRow({ text }: { text: string | null | undefined }) {
  const [open, setOpen] = useState(false);
  const panelId = `${useId()}-job-description`;
  if (!hasJobDescription(text)) return null;
  return (
    <JobDescriptionRowView
      text={text}
      open={open}
      panelId={panelId}
      onToggle={() => setOpen((current) => !current)}
    />
  );
}

/**
 * The row as drawn. A real button, so Enter and Space open and close it as a click does. The
 * text is plain text with its line breaks, never HTML, and is never logged or stored (PRD
 * Section 19).
 */
export function JobDescriptionRowView({
  text,
  open,
  panelId,
  onToggle,
}: {
  text: string;
  open: boolean;
  panelId: string;
  onToggle: () => void;
}) {
  const content = getContent("shared/job-description");
  return (
    <div className={styles.row}>
      <button
        type="button"
        className={styles.toggle}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <FieldIcon name="file" />
        <span className={styles.label}>{content.label}</span>
        <FieldIcon name={open ? "chevronUp" : "chevronDown"} />
      </button>
      <div id={panelId} hidden={!open}>
        {/* Scrolls inside its box, so the page does not grow; focusable to scroll by keyboard. */}
        <div className={styles.text} role="region" aria-label={content.textLabel} tabIndex={0}>
          {text}
        </div>
        <p className={styles.saved}>{content.saved}</p>
      </div>
    </div>
  );
}
