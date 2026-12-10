import Link from "next/link";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { MarketingSection } from "../MarketingShell";
import { Reveal } from "../Reveal";
import styles from "./SmartTargetBand.module.css";

const { smartTarget: text } = getContent("marketing/general-analysis");

/** G2 Smart Target band: points to the other product. Fades in once (G2 notes). */
export function SmartTargetBand() {
  return (
    <MarketingSection label={text.eyebrow}>
      <Reveal effect="fade" className={styles.band}>
        <div>
          <p className={styles.eyebrow}>{text.eyebrow}</p>
          <h2 className={styles.title}>{text.title}</h2>
          <p className={styles.line}>{text.line}</p>
        </div>
        <Link className={styles.button} href={MARKETING_PATHS.smartTarget}>
          {text.button}
        </Link>
      </Reveal>
    </MarketingSection>
  );
}
