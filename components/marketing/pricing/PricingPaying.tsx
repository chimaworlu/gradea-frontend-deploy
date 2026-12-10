import { PRICING_CARD_STAGGER_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection, SectionTitle } from "../MarketingShell";
import { RevealGroup, RevealItem } from "../Reveal";
import styles from "./PricingPaying.module.css";

const { paying: text } = getContent("marketing/pricing");

/**
 * G4 How paying works: naira and dollars side by side (G4 notes). The title fades in, then the
 * columns rise, naira first. No refund, cancel or fee wording here until the billing phase. If the
 * renewal rules change, change this, the plan cards and the renewal question together.
 */
export function PricingPaying() {
  return (
    <MarketingSection label={text.title} centred>
      <RevealGroup>
        <RevealItem index={0} effect="fade">
          <SectionTitle title={text.title} line={text.line} />
        </RevealItem>
        <div className={styles.columns}>
          {text.columns.map((column, index) => (
            <RevealItem
              key={column.title}
              index={index + 1}
              effect="lift"
              staggerMs={PRICING_CARD_STAGGER_MS}
              className={styles.column}
            >
              <h3 className={styles.title}>{column.title}</h3>
              <p className={styles.who}>{column.who}</p>
              <ul className={styles.lines}>
                {column.lines.map((line) => (
                  <li key={line} className={styles.line}>
                    <FieldIcon name="check" className={styles.check} />
                    {line}
                  </li>
                ))}
              </ul>
            </RevealItem>
          ))}
        </div>
      </RevealGroup>
    </MarketingSection>
  );
}
