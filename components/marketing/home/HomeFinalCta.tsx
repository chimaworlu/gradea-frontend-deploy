import Link from "next/link";
import { getContent } from "../../../lib/content";
import { getStartedPath } from "../../../lib/marketing/links";
import { MarketingSection } from "../MarketingShell";
import { Reveal } from "../Reveal";
import styles from "./HomeFinalCta.module.css";

const text = getContent("marketing/home").finalCta;

/**
 * G1 Final CTA: a dark band with the demo panel's fills, centred title, line and a white Upload
 * your CV button. The band fades in once when about half visible; reduced motion shows it
 * finished (G1 notes, "Final CTA"). The button goes to Contact until the app is linked, then to
 * the upload flow (A1).
 */
export function HomeFinalCta() {
  return (
    <MarketingSection label={text.title}>
      <Reveal effect="fade" className={styles.band}>
        <h2 className={styles.title}>{text.title}</h2>
        <p className={styles.line}>{text.line}</p>
        <Link className={styles.button} href={getStartedPath()}>
          {text.button}
        </Link>
      </Reveal>
    </MarketingSection>
  );
}
