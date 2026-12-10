"use client";

import Link from "next/link";
import { ABOUT_BELIEF_STAGGER_MS, ABOUT_CARD_ROW_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { believe, promise } = getContent("marketing/about");

/** G8 What we believe: each row fades in, one after another, as the rule above it draws. */
export function AboutBelieve() {
  return (
    <MarketingSection title={believe.title}>
      <RevealGroup>
        <ul className={styles.beliefs}>
          {believe.items.map((belief, index) => {
            const props = revealItemProps(index, {
              effect: "fade",
              staggerMs: ABOUT_BELIEF_STAGGER_MS,
            });
            return (
              <li
                key={belief.statement}
                {...props}
                className={`${props.className} ${styles.belief}`}
              >
                <p className={styles.statement}>{belief.statement}</p>
                <p className={styles.beliefText}>{belief.text}</p>
              </li>
            );
          })}
        </ul>
      </RevealGroup>
    </MarketingSection>
  );
}

/**
 * G8 What we promise: the ticks and lines fade in one after another, then the Privacy link. The
 * promises match the Privacy page and the product rules: change them together (G8 notes).
 */
export function AboutPromise() {
  const link = revealItemProps(promise.items.length, {
    effect: "fade",
    staggerMs: ABOUT_CARD_ROW_STAGGER_MS,
  });
  return (
    <MarketingSection title={promise.title}>
      <RevealGroup>
        <ul className={styles.promises}>
          {promise.items.map((line, index) => {
            const props = revealItemProps(index, {
              effect: "fade",
              staggerMs: ABOUT_CARD_ROW_STAGGER_MS,
            });
            return (
              <li key={line} {...props} className={`${props.className} ${styles.promise}`}>
                <FieldIcon name="check" className={styles.tick} />
                {line}
              </li>
            );
          })}
        </ul>
        <p {...link} className={`${link.className} ${styles.privacy}`}>
          <Link href={MARKETING_PATHS.privacy}>{promise.privacy}</Link>
        </p>
      </RevealGroup>
    </MarketingSection>
  );
}
