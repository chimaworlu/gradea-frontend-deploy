"use client";

import type { ReactNode } from "react";
import { getContent } from "../../../lib/content";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, RevealItem, revealItemProps } from "../Reveal";
import styles from "./HowSection.module.css";

const { pro } = getContent("marketing/pricing").compare;

interface HowSectionText {
  id: string;
  number: string;
  /** The plans that have it, in the Pricing table's words. */
  tags: readonly string[];
  title: string;
  line: string;
  points: readonly string[];
}

/**
 * One feature of G11: its number, plan tags, title, line and points on one side, its panel on the
 * other. The sides swap from section to section; stacked, the text is always first. The text fades
 * in once, its points one after another. The pills scroll to `id`.
 */
export function HowSection({
  text,
  panelSide = "right",
  wide = false,
  children,
}: {
  text: HowSectionText;
  panelSide?: "left" | "right";
  /** The wider panel of the design (568), for the upload box, the readout and the lines. */
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <MarketingSection label={text.title}>
      <div
        id={text.id}
        tabIndex={-1}
        className={styles.layout}
        data-panel={panelSide}
        data-wide={wide}
      >
        <RevealGroup className={styles.text}>
          <RevealItem index={0} effect="fade">
            <p className={styles.head}>
              <span className={styles.number}>{text.number}</span>
              {text.tags.map((tag) => (
                <span key={tag} className={styles.tag} data-pro={tag === pro}>
                  {tag}
                </span>
              ))}
            </p>
            <h2 className={styles.title}>{text.title}</h2>
            <p className={styles.line}>{text.line}</p>
          </RevealItem>
          <ul className={styles.points}>
            {text.points.map((point, index) => (
              <li key={point} {...revealItemProps(index + 1, { effect: "fade" })}>
                <span className={styles.point}>
                  <FieldIcon name="check" className={styles.check} />
                  {point}
                </span>
              </li>
            ))}
          </ul>
        </RevealGroup>
        <div className={styles.panel}>{children}</div>
      </div>
    </MarketingSection>
  );
}
