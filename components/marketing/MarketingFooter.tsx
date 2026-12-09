import Link from "next/link";
import { fillPlaceholders, getContent } from "../../lib/content";
import { MARKETING_PATHS } from "../../lib/marketing/links";
import { selectShownSocials, toSocialItems } from "../../lib/socials";
import { SocialLinks } from "../SocialLinks";
import styles from "./MarketingFooter.module.css";

type FooterLink = { label: string; href: string; newTab?: boolean };

/**
 * S1 Marketing footer: Product, Company (with Earn with Gradea), Legal, Community and Coming soon,
 * then the copyright, the currency note and the social icons (LinkedIn, TikTok, Facebook,
 * YouTube, X, Instagram, each only when its link is filled). The WhatsApp channel opens in a new
 * tab. Rendered on the server.
 */
export function MarketingFooter({ year = new Date().getFullYear() }: { year?: number }) {
  const text = getContent("marketing/site").footer;
  const socialText = getContent("shared/socials");
  const socials = selectShownSocials(toSocialItems(socialText.items));
  const { product, company, legal, community, comingSoon } = text.columns;
  const columns: Array<{ heading: string; links: FooterLink[] }> = [
    {
      heading: product.heading,
      links: [
        { label: product.generalAnalysis, href: MARKETING_PATHS.generalAnalysis },
        { label: product.smartTarget, href: MARKETING_PATHS.smartTarget },
      ],
    },
    {
      heading: company.heading,
      links: [
        { label: company.about, href: MARKETING_PATHS.about },
        { label: company.howItWorks, href: MARKETING_PATHS.howItWorks },
        { label: company.pricing, href: MARKETING_PATHS.pricing },
        { label: company.contact, href: MARKETING_PATHS.contact },
        { label: company.earn, href: MARKETING_PATHS.earn },
      ],
    },
    {
      heading: legal.heading,
      links: [
        { label: legal.privacy, href: MARKETING_PATHS.privacy },
        { label: legal.terms, href: MARKETING_PATHS.terms },
      ],
    },
    {
      heading: community.heading,
      links: [{ label: community.whatsapp, href: community.whatsappUrl, newTab: true }],
    },
    {
      heading: comingSoon.heading,
      links: [{ label: comingSoon.vote, href: MARKETING_PATHS.comingSoon }],
    },
  ];

  return (
    <footer className={styles.footer} aria-label={text.label}>
      <div className={styles.inner}>
        <div className={styles.columns}>
          {columns.map((column) => (
            <div key={column.heading} className={styles.column}>
              <h2 className={styles.heading}>{column.heading}</h2>
              <ul className={styles.list}>
                {column.links.map((link) => (
                  <li key={link.label}>
                    {link.newTab === true ? (
                      <a
                        className={styles.link}
                        href={link.href}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {link.label}
                        <span className={styles.visuallyHidden}> {text.newTab}</span>
                      </a>
                    ) : (
                      <Link className={styles.link} href={link.href}>
                        {link.label}
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className={styles.bottom}>
          <p className={styles.small}>{fillPlaceholders(text.copyright, { year })}</p>
          <div className={styles.bottomEnd}>
            <p className={styles.small}>{text.currencyNote}</p>
            <SocialLinks
              listLabel={socialText.listLabel}
              linkLabel={socialText.linkLabel}
              items={socials}
              variant="plain"
            />
          </div>
        </div>
      </div>
    </footer>
  );
}
