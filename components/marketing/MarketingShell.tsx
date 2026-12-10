import type { ReactNode } from "react";
import { MarketingFooter } from "./MarketingFooter";
import { SiteNav } from "./MarketingNav";
import { ReloadScrollEnd, ReloadScrollStart } from "./ReloadScroll";
import styles from "./marketing.module.css";

// Without JavaScript nothing waits to be revealed or typed: every block is drawn finished.
const NO_SCRIPT_STYLE =
  "[data-reveal],[data-reveal-item]{opacity:1!important;transform:none!important}[data-typing-ghost]{visibility:visible!important}";

/**
 * Every marketing page (S1): the nav, the page on Warm Paper, then the footer. Pages put their
 * sections in it; each section centres its own 1120 column.
 */
export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className={styles.site}>
      <ReloadScrollStart />
      <SiteNav />
      <main id="main" className={styles.main}>
        {children}
      </main>
      <MarketingFooter />
      <ReloadScrollEnd />
      <noscript>
        <style>{NO_SCRIPT_STYLE}</style>
      </noscript>
    </div>
  );
}

/**
 * One marketing section: 48 above and below (96 between sections; 32 and 64 on phones), the
 * 1120 column centred, then an optional title (Lora Medium), the line under it 8 below, and the
 * content 32 below that (design tokens "marketing site > section rhythm"). A section that draws
 * its own title (to animate it) passes `label` instead, so it keeps its name.
 */
export function MarketingSection({
  id,
  title,
  label,
  line,
  centred = false,
  children,
}: {
  id?: string;
  title?: string;
  label?: string;
  line?: string;
  centred?: boolean;
  children?: ReactNode;
}) {
  return (
    <section id={id} className={styles.section} aria-label={title ?? label}>
      <div className={`${styles.column} ${centred ? styles.centred : ""}`}>
        {title === undefined ? null : <SectionTitle title={title} line={line} />}
        {children === undefined ? null : <div className={styles.content}>{children}</div>}
      </div>
    </section>
  );
}

/** The shared section title: Lora Medium, headline large (30, 26 on phones), and its 16 line. */
export function SectionTitle({ title, line }: { title: string; line?: string }) {
  return (
    <div className={styles.titleBlock}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {line === undefined ? null : <p className={styles.sectionLine}>{line}</p>}
    </div>
  );
}
