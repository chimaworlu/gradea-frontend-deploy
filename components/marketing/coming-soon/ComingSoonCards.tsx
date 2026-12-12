"use client";

import Link from "next/link";
import { useState } from "react";
import { COMING_SOON_CARD_STAGGER_MS, MARKETING_VOTING_LIVE } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./ComingSoon.module.css";

const { features } = getContent("marketing/coming-soon-features");

/**
 * The four feature cards, which fade and rise once, 0.1s apart, when about half visible.
 *
 * Voting off (now, no backend): "I want this" is a link to Contact, which shows the opening soon
 * note. Nothing is counted, stored or sent to analytics (G13 notes, decided 12 Dec).
 * Voting on (Phase 10, PRD FR-57): "I want this" is a button, and a tap turns it into "Counted,
 * thanks" with a tick. Phase 10 adds the save and remembers it per browser; no endpoint exists yet.
 */
export function ComingSoonCards({
  live = MARKETING_VOTING_LIVE,
  voted: votedAtFirst = [],
}: {
  live?: boolean;
  voted?: readonly string[];
}) {
  const [voted, setVoted] = useState<readonly string[]>(votedAtFirst);
  return (
    <RevealGroup>
      <ul className={styles.cards}>
        {features.items.map((feature, index) => {
          const props = revealItemProps(index, { staggerMs: COMING_SOON_CARD_STAGGER_MS });
          const nameId = `feature-${feature.id}`;
          return (
            <li key={feature.id} {...props} className={`${props.className} ${styles.card}`}>
              <h2 id={nameId} className={styles.name}>
                {feature.name}
              </h2>
              <p className={styles.text}>{feature.text}</p>
              <div className={styles.action}>
                {live && voted.includes(feature.id) ? (
                  <p className={styles.counted} role="status">
                    <FieldIcon name="check" className={styles.tick} />
                    {features.counted}
                  </p>
                ) : live ? (
                  <button
                    type="button"
                    className={styles.want}
                    aria-describedby={nameId}
                    onClick={() => setVoted((was) => [...was, feature.id])}
                  >
                    {features.want}
                  </button>
                ) : (
                  <Link
                    className={styles.want}
                    href={MARKETING_PATHS.contact}
                    aria-describedby={nameId}
                  >
                    {features.want}
                  </Link>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </RevealGroup>
  );
}
