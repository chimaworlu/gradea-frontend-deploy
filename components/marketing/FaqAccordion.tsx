"use client";

import { useId, useState } from "react";
import { FieldIcon } from "../icons/FieldIcon";
import { revealItemProps } from "./Reveal";
import styles from "./FaqAccordion.module.css";

export type FaqItem = { question: string; answer: string };

/** The rows open after a press on one row: only that row changes (Marketing dev notes). */
export function toggleRow(open: ReadonlySet<number>, row: number): Set<number> {
  const next = new Set(open);
  if (next.has(row)) next.delete(row);
  else next.add(row);
  return next;
}

/**
 * The marketing FAQ (Marketing dev notes, "FAQ lists are accordions"): every row closed on load,
 * several can be open at once, and a press toggles only that row. A plus when closed, a minus
 * when open, and a hairline under each row. Each question is a real button, so Enter and Space
 * work. The answers are in the page's HTML even while closed, for search and for the FAQ
 * structured data, which is built from the same items. The answer opens with a short height
 * animation, with none under reduced motion. Inside a RevealGroup, `revealFrom` makes each row
 * rise in after the items before it (G1 "Questions": the title first, then the rows).
 */
export function FaqAccordion({
  items,
  headingLevel = 3,
  revealFrom,
}: {
  items: readonly FaqItem[];
  headingLevel?: 2 | 3 | 4;
  revealFrom?: number;
}) {
  const [open, setOpen] = useState<ReadonlySet<number>>(() => new Set());
  const id = useId();
  const Heading = headingLevel === 2 ? "h2" : headingLevel === 4 ? "h4" : "h3";
  return (
    <div className={styles.list}>
      {items.map((item, row) => {
        const isOpen = open.has(row);
        const buttonId = `${id}-question-${row}`;
        const panelId = `${id}-answer-${row}`;
        const reveal = revealFrom === undefined ? undefined : revealItemProps(revealFrom + row);
        return (
          <div
            key={item.question}
            className={`${styles.row} ${reveal?.className ?? ""}`}
            data-open={isOpen}
            data-reveal-item={reveal?.["data-reveal-item"]}
            style={reveal?.style}
          >
            <Heading className={styles.heading}>
              <button
                id={buttonId}
                type="button"
                className={styles.question}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => setOpen((current) => toggleRow(current, row))}
              >
                <span>{item.question}</span>
                <FieldIcon name={isOpen ? "minus" : "plus"} className={styles.icon} />
              </button>
            </Heading>
            <div
              id={panelId}
              role="region"
              aria-labelledby={buttonId}
              className={styles.panel}
              inert={!isOpen}
            >
              <div className={styles.panelInner}>
                <p className={styles.answer}>{item.answer}</p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
