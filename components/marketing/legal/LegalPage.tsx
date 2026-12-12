import { Fragment, type ReactNode } from "react";
import {
  fillPlaceholders,
  placeholderParts,
  supportEmail,
  supportMailto,
} from "../../../lib/content";
import intro from "../general/GeneralHero.module.css";
import { MarketingSection } from "../MarketingShell";
import { LegalContents } from "./LegalContents";
import styles from "./Legal.module.css";

/** One section: its anchor, heading and paragraphs, and a line shown only with the launch offer. */
export interface LegalSection {
  readonly id: string;
  readonly title: string;
  readonly paragraphs: readonly string[];
  readonly offerLine?: string;
}

/** A reading page's text, from its content file (content/marketing/privacy.json, terms.json). */
export interface LegalText {
  readonly header: {
    readonly title: string;
    readonly line: string;
    readonly lastUpdated: string;
    readonly date: string;
  };
  readonly contentsLabel: string;
  readonly sections: readonly LegalSection[];
}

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
 * A calm reading page, Privacy (G5) and Terms (G6): the header, then the contents list beside the
 * sections, each with its own address (/terms#plans-and-payments). No entrance animation and no CTA.
 * A section's launch offer line shows only while the offer is on; off, nothing is left in its place.
 */
export function LegalPage({ text, offerLive = false }: { text: LegalText; offerLive?: boolean }) {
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
        <LegalContents label={text.contentsLabel} sections={sections} />
        <div className={styles.sections}>
          {sections.map((section) => {
            const lines =
              offerLive && section.offerLine !== undefined
                ? [...section.paragraphs, section.offerLine]
                : section.paragraphs;
            return (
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
                {lines.map((words) => (
                  <p key={words} className={styles.text}>
                    {paragraph(words)}
                  </p>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </MarketingSection>
  );
}
