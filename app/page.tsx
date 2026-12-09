import type { Metadata } from "next";
import Image from "next/image";
import { SocialLinks } from "../components/SocialLinks";
import { MarketingShell } from "../components/marketing/MarketingShell";
import { HomePage, homeMetadata } from "../components/marketing/home/HomePage";
import { WaitingScanRedirect } from "../components/scan/WaitingScanRedirect";
import { fillPlaceholders, getContent } from "../lib/content";
import { HOMEPAGE_AT_ROOT } from "../lib/marketing/links";
import { selectShownSocials, toSocialItems } from "../lib/socials";
import styles from "./page.module.css";

// G12 Coming-soon landing page (FR-55). It stays at / until the full marketing site launches.
// No form: Gradea collects no emails here and the page makes no API call (PRD FR-55).
const content = getContent("marketing/coming-soon");
const socialText = getContent("shared/socials");
const socials = selectShownSocials(toSocialItems(socialText.items));

// Indexable on purpose (Marketing dev notes, "Coming soon page: keep indexable").
const comingSoonMetadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
};

// One setting (lib/marketing/links.ts) moves the G1 homepage onto / at launch.
export const metadata: Metadata = HOMEPAGE_AT_ROOT ? homeMetadata(false) : comingSoonMetadata;

export default function RootPage() {
  if (HOMEPAGE_AT_ROOT) {
    return (
      <MarketingShell>
        <HomePage />
      </MarketingShell>
    );
  }
  return <ComingSoonPage />;
}

function ComingSoonPage() {
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        {/* Logo / Lockup, used exactly as exported (never redrawn). 107 x 32 is the file's own size. */}
        <Image
          src="/brand/gradea-logo-light.svg"
          alt={content.header.logoAlt}
          width={107}
          height={32}
          priority
        />
      </header>

      <main className={styles.main}>
        <p className={styles.tag}>{content.hero.tag}</p>
        <h1 className={styles.headline}>{content.hero.headline}</h1>
        <p className={styles.subline}>{content.hero.subline}</p>
        <p className={styles.follow}>{content.hero.follow}</p>
      </main>

      <footer className={styles.footer}>
        <SocialLinks
          listLabel={socialText.listLabel}
          linkLabel={socialText.linkLabel}
          items={socials}
        />
        <p className={styles.copyright}>
          {fillPlaceholders(content.footer.copyright, { year: new Date().getFullYear() })}
        </p>
      </footer>
      <WaitingScanRedirect />
    </div>
  );
}
