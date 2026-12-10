"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type DragEvent, type ReactNode } from "react";
import { getContent } from "../../lib/content";
import { getStartedPath } from "../../lib/marketing/links";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./home/HomeHero.module.css";

/**
 * The one white box both composers sit in. While a file is dragged over it the outline turns
 * navy with a light tint; a dropped file goes to Contact. Dragged text is left alone, so
 * it can still be dropped into the job description.
 */
export function DropCard({
  className,
  label,
  children,
}: {
  className?: string;
  label?: string;
  children: ReactNode;
}) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);

  function onDragOver(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    event.preventDefault();
    setDragging(true);
  }

  function onDragLeave(event: DragEvent<HTMLDivElement>) {
    // Moving between the things inside the box is not leaving it.
    const to = event.relatedTarget;
    if (to instanceof Node && event.currentTarget.contains(to)) return;
    setDragging(false);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes("Files")) return;
    // The file is never read: until the app is linked, a drop only leads to Contact.
    event.preventDefault();
    setDragging(false);
    router.push(getStartedPath());
  }

  return (
    <div
      className={`${styles.card} ${className ?? ""}`}
      data-dragging={dragging}
      role={label === undefined ? undefined : "group"}
      aria-label={label}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {children}
    </div>
  );
}

/**
 * The General upload box, the same on the homepage, General Analysis and How it works: drag a CV
 * or choose a file. `addedFile` is a sample file's name, drawn as added (G11 section 01 only).
 */
export function HeroUpload({ addedFile }: { addedFile?: string }) {
  const text = getContent("marketing/home").hero.general;
  return (
    <DropCard className={styles.dropZone} label={text.label}>
      {/* The outline: CSS borders cannot set the length of a dash or its gap. */}
      <svg aria-hidden="true" className={styles.dashes}>
        <rect />
      </svg>
      <FieldIcon name={addedFile ? "file" : "upload"} className={styles.dropIcon} />
      {addedFile ? (
        <p className={`${styles.dropTitle} ${styles.addedFile}`}>
          {addedFile}
          <FieldIcon name="check" className={styles.addedIcon} />
        </p>
      ) : (
        <p className={styles.dropTitle}>{text.drop}</p>
      )}
      <Link className={styles.secondary} href={getStartedPath()} data-hero-focus>
        {text.choose}
      </Link>
      <p className={styles.rules}>{text.rules}</p>
    </DropCard>
  );
}
