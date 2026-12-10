"use client";

import { useId, useState } from "react";
import { FieldIcon } from "../icons/FieldIcon";
import { revealItemProps } from "./Reveal";
import styles from "./FaqAccordion.module.css";

export type FaqItem = { question: string; answer: string };

/**
 * The open row after a press on one row (Marketing FAQ rule, 10 Dec): one row open at a time. A
 * press on a closed row opens it and closes the one that was open; a press on the open row
 * closes it. null means every row is closed.
 */
export function toggleRow(open: number | null, row: number): number | null {
  return open === row ? null : row;
}

/**
 * The marketing FAQ (Marketing dev notes, "FAQ lists are accordions"): every row closed on load
 * and one row open at a time: opening a row closes the open one, which slides shut as the new
 * one slides open. A plus when closed, a minus when open, and a hairline under each row. Each question is a real button, so Enter and Space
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
  const [open, setOpen] = useState<number | null>(null);
  const id = useId();
  const Heading = headingLevel === 2 ? "h2" : headingLevel === 4 ? "h4" : "h3";
  return (
    <div className={styles.list}>
      {items.map((item, row) => {
        const isOpen = open === row;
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
