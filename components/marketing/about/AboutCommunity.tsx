import { getContent } from "../../../lib/content";
import { MarketingSection } from "../MarketingShell";
import { Reveal } from "../Reveal";
import styles from "./About.module.css";

const { community: text } = getContent("marketing/about");
// The same channel as the footer's link, from one place.
const { whatsappUrl } = getContent("marketing/site").footer.columns.community;

/** G8 Community: one white band that fades in once; the button opens the channel in a new tab. */
export function AboutCommunity() {
  return (
    <MarketingSection label={text.label}>
      <Reveal effect="fade" className={styles.community}>
        <div>
          <p className={styles.label}>{text.label}</p>
          <h2 className={styles.communityTitle}>{text.title}</h2>
          <p className={styles.communityLine}>{text.line}</p>
        </div>
        <a className={styles.channel} href={whatsappUrl} target="_blank" rel="noopener noreferrer">
          {text.button}
        </a>
      </Reveal>
    </MarketingSection>
  );
}
