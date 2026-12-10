import Link from "next/link";
import { MARKETING_PATHS } from "../../lib/marketing/links";
import { faqStructuredData } from "../../lib/marketing/structured-data";
import { FaqAccordion } from "./FaqAccordion";
import { MarketingSection, SectionTitle } from "./MarketingShell";
import { RevealGroup, RevealItem } from "./Reveal";
import styles from "./home/HomeQuestions.module.css";

export interface QuestionsText {
  title: string;
  items: readonly { question: string; answer: string }[];
  more: string;
  contact: string;
}

/**
 * A page's questions (G1, G2): a centred title, the rows (all closed on load, one open at a time: opening a
 * row closes the open one), then "Still have a question?" and Contact us. The title and the rows
 * fade and rise 0.08s apart once about half visible; reduced motion shows them at once (G1
 * notes, "Questions"). The FAQ structured data is built from the same items as the rows (PRD
 * Section 27).
 */
export function QuestionsSection({ text }: { text: QuestionsText }) {
  const rows = text.items.length;
  return (
    <MarketingSection label={text.title} centred>
      <RevealGroup>
        <RevealItem index={0}>
          <SectionTitle title={text.title} />
        </RevealItem>
        <div className={styles.list}>
          <FaqAccordion items={text.items} revealFrom={1} />
        </div>
        <RevealItem index={rows + 1} className={styles.more}>
          <p className={styles.moreText}>
            {text.more}{" "}
            <Link className={styles.contact} href={MARKETING_PATHS.contact}>
              {text.contact}
            </Link>
          </p>
        </RevealItem>
      </RevealGroup>
      <script
        type="application/ld+json"
        // The answers are this page's own content file, written as JSON with "<" escaped.
        dangerouslySetInnerHTML={{ __html: faqStructuredData(text.items) }}
      />
    </MarketingSection>
  );
}
