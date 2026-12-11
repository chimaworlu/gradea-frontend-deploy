"use client";

import Link from "next/link";
import { ABOUT_CARD_ROW_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FieldIcon, type FieldIconName } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { does: text } = getContent("marketing/about");

/** The icons this page uses, so a content file names one by its key and nothing else. */
const ICONS: readonly FieldIconName[] = ["chartColumn", "penLine", "target", "trendingUp"];

/** The page a step links to, from its key in the content file. */
export function stepPath(page: string): string {
  const found = Object.entries(MARKETING_PATHS).find(([key]) => key === page);
  if (found === undefined) throw new Error(`No marketing page "${page}".`);
  return found[1];
}

export function iconFor(icon: string, icons: readonly FieldIconName[] = ICONS): FieldIconName {
  const found = icons.find((name) => name === icon);
  if (found === undefined) throw new Error(`No icon "${icon}".`);
  return found;
}

/**
 * G8 What Gradea does: the dark band fades in, then its four steps fade and rise left to right,
 * 0.1s apart, each with its icon (G8 notes). It covers grading, the ATS view, flagged lines, fixing,
 * Smart Target and re-scoring, so it never reads as a tool that only shows problems.
 */
export function AboutDoes() {
  const band = revealItemProps(0, { effect: "fade" });
  return (
    <MarketingSection label={text.label}>
      <RevealGroup>
        <div {...band} className={`${band.className} ${styles.band}`}>
          <h2 className={styles.bandTitle}>{text.label}</h2>
          <p className={styles.bandLine}>{text.line}</p>
          <ol className={styles.steps}>
            {text.steps.map((step, index) => {
              const props = revealItemProps(index + 3, { staggerMs: ABOUT_CARD_ROW_STAGGER_MS });
              return (
                <li key={step.number} {...props} className={`${props.className} ${styles.step}`}>
                  <span className={styles.stepHead}>
                    <span className={styles.stepIcon}>
                      <FieldIcon name={iconFor(step.icon)} className={styles.icon} />
                    </span>
                    <span className={styles.stepNumber}>{step.number}</span>
                  </span>
                  <h3 className={styles.stepName}>{step.name}</h3>
                  <p className={styles.stepText}>{step.text}</p>
                  <Link href={stepPath(step.page)} className={styles.stepLink}>
                    {step.link}
                  </Link>
                </li>
              );
            })}
          </ol>
        </div>
      </RevealGroup>
    </MarketingSection>
  );
}
