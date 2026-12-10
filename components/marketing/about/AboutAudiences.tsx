"use client";

import { ABOUT_CARD_ROW_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { FieldIcon, type FieldIconName } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import { iconFor } from "./AboutDoes";
import styles from "./About.module.css";

const { audiences: text } = getContent("marketing/about");

const ICONS: readonly FieldIconName[] = ["graduationCap", "briefcase", "users", "refreshCw"];

/** G8 Who Gradea is for: four cards, each with its icon, fade and rise left to right 0.1s apart. */
export function AboutAudiences() {
  return (
    <MarketingSection title={text.title}>
      <RevealGroup>
        <ul className={styles.audiences}>
          {text.items.map((audience, index) => {
            const props = revealItemProps(index, { staggerMs: ABOUT_CARD_ROW_STAGGER_MS });
            return (
              <li
                key={audience.name}
                {...props}
                className={`${props.className} ${styles.audience}`}
              >
                <span className={styles.audienceIcon}>
                  <FieldIcon name={iconFor(audience.icon, ICONS)} className={styles.icon} />
                </span>
                <h3 className={styles.audienceName}>{audience.name}</h3>
                <p className={styles.audienceText}>{audience.text}</p>
              </li>
            );
          })}
        </ul>
      </RevealGroup>
    </MarketingSection>
  );
}
