"use client";

import Image from "next/image";
import { ABOUT_CARD_ROW_STAGGER_MS, ABOUT_FOUNDER_PHOTO } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { toSocialItems } from "../../../lib/socials";
import { FieldIcon } from "../../icons/FieldIcon";
import { SocialIcon } from "../../icons/SocialIcon";
import { MarketingSection } from "../MarketingShell";
import { RevealGroup, revealItemProps } from "../Reveal";
import styles from "./About.module.css";

const { founder: text } = getContent("marketing/about");
const links = toSocialItems(text.links);

/**
 * The founder's photo, or until there is one a neutral photo icon on Warm Paper. The photo is one
 * setting, ABOUT_FOUNDER_PHOTO in lib/config.ts (G8 notes, "Founder photo").
 */
export function FounderPhoto({ src }: { src: string | null }) {
  return (
    <span className={styles.photo}>
      {src === null ? (
        <FieldIcon name="user" className={styles.photoIcon} />
      ) : (
        <Image src={src} alt={text.name} fill sizes="6rem" className={styles.photoImage} />
      )}
    </span>
  );
}

/**
 * G8 Who is behind it: the founder card fades in, then its LinkedIn and X buttons. They open in a
 * new tab, each named for screen readers; on phones they drop under the text.
 */
export function AboutFounder() {
  const card = revealItemProps(0, { effect: "fade" });
  return (
    <MarketingSection label={text.label}>
      <RevealGroup>
        <div {...card} className={`${card.className} ${styles.founder}`}>
          <FounderPhoto src={ABOUT_FOUNDER_PHOTO} />
          <div className={styles.founderText}>
            <h2 className={styles.founderLabel}>{text.label}</h2>
            <p className={styles.founderName}>{text.name}</p>
            <p className={styles.founderRole}>{text.role}</p>
            <p className={styles.founderTitle}>{text.title}</p>
            <p className={styles.founderPlace}>{text.place}</p>
          </div>
          <ul className={styles.founderLinks}>
            {links.map((link, index) => {
              const props = revealItemProps(index + 3, {
                effect: "fade",
                staggerMs: ABOUT_CARD_ROW_STAGGER_MS,
              });
              return (
                <li key={link.network} {...props}>
                  <a
                    className={styles.founderLink}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={fillPlaceholders(text.linkLabel, {
                      person: text.name,
                      network: link.name,
                    })}
                  >
                    <SocialIcon network={link.network} />
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      </RevealGroup>
    </MarketingSection>
  );
}
