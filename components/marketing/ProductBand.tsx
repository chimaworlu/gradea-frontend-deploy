import Link from "next/link";
import { MarketingSection } from "./MarketingShell";
import { Reveal } from "./Reveal";
import styles from "./ProductBand.module.css";

/** A band that points to the other product (G2 to Smart Target, G3 to General Analysis). Fades in once. */
export function ProductBand({
  text,
  href,
}: {
  text: { eyebrow: string; title: string; line: string; button: string };
  href: string;
}) {
  return (
    <MarketingSection label={text.eyebrow}>
      <Reveal effect="fade" className={styles.band}>
        <div>
          <p className={styles.eyebrow}>{text.eyebrow}</p>
          <h2 className={styles.title}>{text.title}</h2>
          <p className={styles.line}>{text.line}</p>
        </div>
        <Link className={styles.button} href={href}>
          {text.button}
        </Link>
      </Reveal>
    </MarketingSection>
  );
}
