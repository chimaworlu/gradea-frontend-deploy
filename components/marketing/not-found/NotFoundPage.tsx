import Link from "next/link";
import { getContent } from "../../../lib/content";
import { MARKETING_PATHS, getStartedPath } from "../../../lib/marketing/links";
import { MarketingSection } from "../MarketingShell";
import styles from "./NotFound.module.css";

const text = getContent("marketing/not-found");

/**
 * G9 404 (G9 notes): the label, the heading and the line, then Go to homepage and Check my CV,
 * then three links. Check my CV goes to Contact with the opening soon note until the site is
 * live, like every product button. No animation. The signed-in variant waits for the app link.
 */
export function NotFoundPage() {
  const links = [
    { href: MARKETING_PATHS.pricing, label: text.links.pricing },
    { href: MARKETING_PATHS.smartTarget, label: text.links.smartTarget },
    { href: MARKETING_PATHS.contact, label: text.links.contact },
  ];
  return (
    <MarketingSection label={text.heading} centred>
      <div className={styles.page}>
        <p className={styles.label}>{text.label}</p>
        <h1 className={styles.title}>{text.heading}</h1>
        <p className={styles.line}>{text.line}</p>
        <div className={styles.buttons}>
          <Link className={styles.primary} href={MARKETING_PATHS.home}>
            {text.buttons.home}
          </Link>
          <Link className={styles.secondary} href={getStartedPath()}>
            {text.buttons.check}
          </Link>
        </div>
        <ul className={styles.links}>
          {links.map((link) => (
            <li key={link.href}>
              <Link className={styles.link} href={link.href}>
                {link.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </MarketingSection>
  );
}
