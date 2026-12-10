import Link from "next/link";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { MarketingSection } from "../MarketingShell";
import band from "../ProductBand.module.css";
import { RevealGroup, RevealItem } from "../Reveal";
import styles from "./HowWays.module.css";

const text = getContent("marketing/how-it-works").ways;
const WAYS = [
  { ...text.generalAnalysis, href: MARKETING_PATHS.generalAnalysis },
  { ...text.smartTarget, href: MARKETING_PATHS.smartTarget },
];

/** G11 Two ways to scan: a card to each product page. They fade and rise, left then right. */
export function HowWays() {
  return (
    <MarketingSection title={text.title}>
      <RevealGroup className={styles.cards}>
        {WAYS.map((way, index) => (
          <RevealItem key={way.href} index={index} className={styles.card}>
            <h3 className={styles.title}>{way.title}</h3>
            <p className={styles.line}>{way.line}</p>
            <Link className={`${band.button} ${styles.button}`} href={way.href}>
              {way.button}
            </Link>
          </RevealItem>
        ))}
      </RevealGroup>
    </MarketingSection>
  );
}
