import { getContent, supportEmail, supportMailto } from "../../../lib/content";
import { MARKETING_APP_LINKED } from "../../../lib/marketing/links";
import { FieldIcon } from "../../icons/FieldIcon";
import { SocialIcon } from "../../icons/SocialIcon";
import intro from "../general/GeneralHero.module.css";
import { MarketingSection } from "../MarketingShell";
import styles from "./Contact.module.css";

const text = getContent("marketing/contact");
// The same channel as the footer's link, from one place.
const { whatsappUrl } = getContent("marketing/site").footer.columns.community;

/**
 * G7 Contact, the "Before backend" version (G7 notes, "BUILD NOW"): the opening soon note, the
 * title and the two ways to reach us. No form until POST /api/contact exists (Phase 10), and no
 * animation. The note shows until the site is live, behind the same flag as the product buttons.
 */
export function ContactPage({ live = MARKETING_APP_LINKED }: { live?: boolean }) {
  const { email, whatsapp } = text.ways;
  return (
    <MarketingSection label={text.hero.title}>
      {live ? null : (
        <div className={styles.soon} role="note">
          <p className={styles.soonTitle}>{text.openingSoon.title}</p>
          <p className={styles.soonLine}>{text.openingSoon.line}</p>
        </div>
      )}
      <div className={styles.intro}>
        <h1 className={intro.title}>{text.hero.title}</h1>
        <p className={styles.line}>{text.hero.line}</p>
      </div>
      <ul className={styles.ways} aria-label={text.ways.label}>
        <li className={styles.way}>
          <span className={styles.wayIcon}>
            <FieldIcon name="mail" className={styles.icon} />
          </span>
          <h2 className={styles.wayTitle}>{email.title}</h2>
          <p className={styles.action}>
            <a className={styles.email} href={supportMailto()}>
              {supportEmail()}
            </a>
          </p>
          <p className={styles.wayLine}>{email.line}</p>
        </li>
        <li className={styles.way}>
          <span className={styles.wayIcon}>
            <SocialIcon network="whatsapp" className={styles.icon} />
          </span>
          <h2 className={styles.wayTitle}>{whatsapp.title}</h2>
          <p className={styles.action}>
            <a
              className={styles.channel}
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={whatsapp.buttonLabel}
            >
              {whatsapp.button}
            </a>
          </p>
          <p className={styles.wayLine}>{whatsapp.line}</p>
        </li>
      </ul>
    </MarketingSection>
  );
}
