"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { getContent } from "../../lib/content";
import {
  DASHBOARD_PATH,
  MARKETING_APP_LINKED,
  MARKETING_PATHS,
  getStartedPath,
  logInPath,
  navCurrent,
  type NavCurrent,
} from "../../lib/marketing/links";
import { fetchViewer, viewerFrom } from "../../lib/scan/upload";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./MarketingNav.module.css";

function productPath(key: string): string {
  return key === "smartTarget" ? MARKETING_PATHS.smartTarget : MARKETING_PATHS.generalAnalysis;
}

/**
 * S1 Marketing nav: the logo, Product (General Analysis and Smart Target), How it works and
 * Pricing, then Log in and Get started, or Go to dashboard once signed in. The current page's
 * link is navy and semi bold. Under 1024 the links fold into a menu button.
 */
export function MarketingNav({ current, signedIn }: { current: NavCurrent; signedIn: boolean }) {
  const text = getContent("marketing/site").nav;
  const [productOpen, setProductOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const productButton = useRef<HTMLButtonElement>(null);
  const productBox = useRef<HTMLDivElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const ids = useId();
  const productMenuId = `${ids}-product`;
  const phoneMenuId = `${ids}-menu`;

  // A press anywhere else closes the Product menu.
  useEffect(() => {
    if (!productOpen) return;
    const onPress = (event: PointerEvent) => {
      if (event.target instanceof Node && productBox.current?.contains(event.target)) return;
      setProductOpen(false);
    };
    document.addEventListener("pointerdown", onPress);
    return () => document.removeEventListener("pointerdown", onPress);
  }, [productOpen]);

  function onProductKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || !productOpen) return;
    event.preventDefault();
    setProductOpen(false);
    productButton.current?.focus();
  }

  function onMenuKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== "Escape" || !menuOpen) return;
    event.preventDefault();
    setMenuOpen(false);
    menuButton.current?.focus();
  }

  const linkClass = (isCurrent: boolean) => `${styles.link} ${isCurrent ? styles.current : ""}`;
  const currentPage = (isCurrent: boolean) => (isCurrent ? "page" : undefined);

  const actions = signedIn ? (
    <Link className={styles.primary} href={DASHBOARD_PATH}>
      {text.goToDashboard}
    </Link>
  ) : (
    <>
      <Link className={styles.logIn} href={logInPath()}>
        {text.logIn}
      </Link>
      <Link className={styles.primary} href={getStartedPath()}>
        {text.getStarted}
      </Link>
    </>
  );

  return (
    <header className={styles.header} onKeyDown={onMenuKey}>
      <a className={styles.skip} href="#main">
        {text.skipToContent}
      </a>
      <nav className={styles.bar} aria-label={text.label}>
        <Link className={styles.logo} href={MARKETING_PATHS.home} aria-label={text.homeLabel}>
          {/* Logo / Lockup, used exactly as exported (never redrawn). */}
          <Image src="/brand/gradea-logo-light.svg" alt="" width={107} height={32} priority />
        </Link>

        <ul className={styles.links}>
          <li>
            <div
              ref={productBox}
              className={styles.product}
              onMouseEnter={() => setProductOpen(true)}
              onMouseLeave={() => setProductOpen(false)}
              onKeyDown={onProductKey}
              onBlur={(event) => {
                if (!(event.relatedTarget instanceof Node)) return;
                if (!event.currentTarget.contains(event.relatedTarget)) setProductOpen(false);
              }}
            >
              <button
                ref={productButton}
                type="button"
                className={`${linkClass(current === "product")} ${styles.productButton}`}
                aria-expanded={productOpen}
                aria-controls={productMenuId}
                onClick={() => setProductOpen((open) => !open)}
              >
                {text.product}
                <FieldIcon name="chevronDown" className={styles.chevron} />
              </button>
              <ul id={productMenuId} className={styles.productMenu} hidden={!productOpen}>
                {text.productItems.map((item) => (
                  <li key={item.key}>
                    <Link
                      className={styles.productItem}
                      href={productPath(item.key)}
                      onClick={() => setProductOpen(false)}
                    >
                      <span className={styles.productLabel}>{item.label}</span>
                      <span className={styles.productLine}>{item.line}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <li>
            <Link
              className={linkClass(current === "howItWorks")}
              href={MARKETING_PATHS.howItWorks}
              aria-current={currentPage(current === "howItWorks")}
            >
              {text.howItWorks}
            </Link>
          </li>
          <li>
            <Link
              className={linkClass(current === "pricing")}
              href={MARKETING_PATHS.pricing}
              aria-current={currentPage(current === "pricing")}
            >
              {text.pricing}
            </Link>
          </li>
        </ul>

        <div className={styles.actions}>{actions}</div>

        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls={phoneMenuId}
          aria-label={menuOpen ? text.closeMenu : text.openMenu}
          onClick={() => setMenuOpen((open) => !open)}
        >
          <FieldIcon name={menuOpen ? "close" : "menu"} className={styles.menuIcon} />
        </button>
      </nav>

      {/* Phones and tablets: the same links, stacked under the bar. */}
      <div id={phoneMenuId} className={styles.phoneMenu} hidden={!menuOpen}>
        <p className={styles.phoneGroup}>{text.product}</p>
        <ul className={styles.phoneList}>
          {text.productItems.map((item) => (
            <li key={item.key}>
              <Link
                className={styles.phoneProduct}
                href={productPath(item.key)}
                onClick={() => setMenuOpen(false)}
              >
                <span className={styles.productLabel}>{item.label}</span>
                <span className={styles.productLine}>{item.line}</span>
              </Link>
            </li>
          ))}
          <li>
            <Link
              className={`${styles.phoneLink} ${current === "howItWorks" ? styles.current : ""}`}
              href={MARKETING_PATHS.howItWorks}
              aria-current={currentPage(current === "howItWorks")}
              onClick={() => setMenuOpen(false)}
            >
              {text.howItWorks}
            </Link>
          </li>
          <li>
            <Link
              className={`${styles.phoneLink} ${current === "pricing" ? styles.current : ""}`}
              href={MARKETING_PATHS.pricing}
              aria-current={currentPage(current === "pricing")}
              onClick={() => setMenuOpen(false)}
            >
              {text.pricing}
            </Link>
          </li>
        </ul>
        <div className={styles.phoneActions}>{actions}</div>
      </div>
    </header>
  );
}

/**
 * The nav as pages use it: the current page from the address, and the session checked once per
 * page load (AGENTS.md section 5), only once the site is linked to the app. Until then it shows
 * the logged-out version and makes no request.
 */
export function SiteNav() {
  const pathname = usePathname();
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    if (!MARKETING_APP_LINKED) return;
    let live = true;
    void fetchViewer().then((result) => {
      if (live) setSignedIn(viewerFrom(result).kind === "signedIn");
    });
    return () => {
      live = false;
    };
  }, []);

  return <MarketingNav current={navCurrent(pathname)} signedIn={signedIn} />;
}
