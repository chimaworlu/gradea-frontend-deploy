"use client";

import Link from "next/link";
import { HOW_STEP_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import questions from "../home/HomeQuestions.module.css";
import { RevealGroup, revealItemProps } from "../Reveal";
import { HowSection } from "./HowSection";
import styles from "./HowPanels.module.css";

const text = getContent("marketing/how-it-works").yourData;

/**
 * G11 10: what happens to a CV, step by step, fading in from the top. This wording must stay the
 * same as the Privacy page (G11 notes; PRD Section 19): change both together.
 */
export function HowYourData() {
  return (
    <HowSection text={text} panelSide="left" wide>
      <RevealGroup className={styles.white}>
        <ol className={styles.steps}>
          {text.steps.map((step, index) => (
            <li
              key={step}
              {...revealItemProps(text.points.length + index, {
                effect: "fade",
                staggerMs: HOW_STEP_STAGGER_MS,
              })}
            >
              <span className={styles.step}>
                <FieldIcon name="check" className={styles.stepIcon} />
                {step}
              </span>
            </li>
          ))}
        </ol>
        <p className={styles.privacy}>
          <Link className={questions.contact} href={MARKETING_PATHS.privacy}>
            {text.privacy}
          </Link>
        </p>
      </RevealGroup>
    </HowSection>
  );
}
