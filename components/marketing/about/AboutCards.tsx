"use client";

import { ABOUT_CARD_ROW_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { FieldIcon, type FieldIconName } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import { iconFor } from "./AboutDoes";
import styles from "./About.module.css";

const { audiences, ai } = getContent("marketing/about");

/** Four flat white cards, each with its icon, that fade and rise left to right 0.1s apart. */
function IconCards({
  title,
  line,
  items,
  icons,
}: {
  title: string;
  line?: string;
  items: readonly { icon: string; name: string; text: string }[];
  icons: readonly FieldIconName[];
}) {
  return (
    <MarketingSection title={title} line={line}>
      <RevealGroup>
        <ul className={styles.audiences}>
          {items.map((card, index) => {
            const props = revealItemProps(index, { staggerMs: ABOUT_CARD_ROW_STAGGER_MS });
            return (
              <li key={card.name} {...props} className={`${props.className} ${styles.audience}`}>
                <span className={styles.audienceIcon}>
                  <FieldIcon name={iconFor(card.icon, icons)} className={styles.icon} />
                </span>
                <h3 className={styles.audienceName}>{card.name}</h3>
                <p className={styles.audienceText}>{card.text}</p>
              </li>
            );
          })}
        </ul>
      </RevealGroup>
    </MarketingSection>
  );
}

/** G8 Who Gradea is for. */
export function AboutAudiences() {
  return (
    <IconCards
      title={audiences.title}
      items={audiences.items}
      icons={["graduationCap", "briefcase", "users", "refreshCw"]}
    />
  );
}

/**
 * G8 How we use AI. Its words match the Privacy page and the product rules (no invented
 * experience, no training on CVs): change them together (G8 notes, copy rules).
 */
export function AboutAi() {
  return (
    <IconCards
      title={ai.title}
      line={ai.line}
      items={ai.items}
      icons={["file", "circleCheck", "shield", "lock"]}
    />
  );
}
