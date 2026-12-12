import { Fragment, type ReactNode } from "react";
import {
  fillPlaceholders,
  getContent,
  placeholderParts,
  supportEmail,
  supportMailto,
} from "../../../lib/content";
import intro from "../general/GeneralHero.module.css";
import { MarketingSection } from "../MarketingShell";
import { PrivacyContents } from "./PrivacyContents";
import styles from "./Privacy.module.css";

const text = getContent("marketing/privacy");

/** A paragraph's words, with the support address as a mailto link where it says {email}. */
function paragraph(words: string): ReactNode {
  return placeholderParts<ReactNode>(words, {
    email: (
      <a className={styles.email} href={supportMailto()}>
        {supportEmail()}
      </a>
    ),
  }).map((part, index) => <Fragment key={index}>{part}</Fragment>);
}

/**
 * G5 Privacy: a calm reading page (G5 notes). The header, then the contents list beside the eight
 * sections, each with its own address (/privacy#how-long-we-keep-it). Every statement is the notes'
 * exact copy, from the PRD (sections 12, 18, 19, FR-47, FR-54). No entrance animation and no CTA.
 */
export function PrivacyPage() {
  const { header, sections } = text;
  return (
    <MarketingSection label={header.title}>
      <div className={styles.header}>
        <h1 className={intro.title}>{header.title}</h1>
        <p className={styles.line}>{header.line}</p>
        <p className={styles.updated}>
          {fillPlaceholders(header.lastUpdated, { date: header.date })}
        </p>
      </div>
      <div className={styles.layout}>
        <PrivacyContents />
        <div className={styles.sections}>
          {sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className={styles.section}
              aria-labelledby={`${section.id}-title`}
              tabIndex={-1}
            >
              <h2 id={`${section.id}-title`} className={styles.title}>
                {section.title}
              </h2>
              {section.paragraphs.map((words) => (
                <p key={words} className={styles.text}>
                  {paragraph(words)}
                </p>
              ))}
            </section>
          ))}
        </div>
      </div>
    </MarketingSection>
  );
}
