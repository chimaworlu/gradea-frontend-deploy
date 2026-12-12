import Link from "next/link";
import { getContent } from "../../../lib/content";
import { getStartedPath } from "../../../lib/marketing/links";
import { MarketingSection } from "../MarketingShell";
import { ComingSoonCards } from "./ComingSoonCards";
import styles from "./ComingSoon.module.css";

const text = getContent("marketing/coming-soon-features");

/**
 * G13 Coming soon features, the vote page (G13 notes): the label, heading and line, four feature
 * cards with "I want this", then "Not ready to wait?". No backend yet: nothing is counted, stored
 * or sent to analytics.
 */
export function ComingSoonPage() {
  return (
    <MarketingSection label={text.hero.title}>
      <div className={styles.intro}>
        <p className={styles.pill}>{text.hero.label}</p>
        <h1 className={styles.title}>{text.hero.title}</h1>
        <p className={styles.line}>{text.hero.line}</p>
      </div>
      <ComingSoonCards />
      <p className={styles.wait}>
        <span>{text.wait.line}</span>{" "}
        <Link className={styles.waitLink} href={getStartedPath()}>
          {text.wait.button}
        </Link>
      </p>
    </MarketingSection>
  );
}
