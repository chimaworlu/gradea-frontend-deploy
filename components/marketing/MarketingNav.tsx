"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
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

/** Each panel row knows its place, so the rows fade in one after another. */
function rowOrder(index: number): CSSProperties & Record<"--order", number> {
  return { "--order": index };
}

/**
 * The Product menu's arrow keys: which item gets focus next, or null for a key it ignores.
 * `current` is -1 when focus is on the Product button. Down and Up wrap round; Home and End jump.
 */
export function productMenuFocus(key: string, current: number, count: number): number | null {
  if (count < 1) return null;
  switch (key) {
    case "ArrowDown":
      return current < 0 ? 0 : (current + 1) % count;
    case "ArrowUp":
      return current < 0 ? count - 1 : (current - 1 + count) % count;
    case "Home":
      return 0;
    case "End":
      return count - 1;
    default:
      return null;
  }
}

/** The folded menu (under 1024): open or closed, and Product expanded or not. */
export type PhoneMenuState = { open: boolean; productOpen: boolean };
export type PhoneMenuAction =
  { type: "toggle" } | { type: "close" } | { type: "toggleProduct" } | { type: "key"; key: string };

export const PHONE_MENU_CLOSED: PhoneMenuState = { open: false, productOpen: false };

/** Opening always starts with Product collapsed; Escape closes the whole menu. */
export function phoneMenuReducer(state: PhoneMenuState, action: PhoneMenuAction): PhoneMenuState {
  switch (action.type) {
    case "toggle":
      return state.open ? PHONE_MENU_CLOSED : { open: true, productOpen: false };
    case "close":
      return PHONE_MENU_CLOSED;
    case "toggleProduct":
      return state.open ? { ...state, productOpen: !state.productOpen } : state;
    case "key":
      return action.key === "Escape" && state.open ? PHONE_MENU_CLOSED : state;
  }
}

/**
 * S1 Marketing nav: the logo, Product (General Analysis and Smart Target), How it works and
 * Pricing, then Log in and Get started, or Go to dashboard once signed in. The current page's
 * link is navy and semi bold. Under 1024 the links fold into a menu button.
 */
export function MarketingNav({ current, signedIn }: { current: NavCurrent; signedIn: boolean }) {
  const text = getContent("marketing/site").nav;
  const [productOpen, setProductOpen] = useState(false);
  const [phone, dispatchPhone] = useReducer(phoneMenuReducer, PHONE_MENU_CLOSED);
  const menuOpen = phone.open;
  const productButton = useRef<HTMLButtonElement>(null);
  const productBox = useRef<HTMLDivElement>(null);
  const pendingFocus = useRef<number | null>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  const ids = useId();
  const productMenuId = `${ids}-product`;
  const phoneMenuId = `${ids}-menu`;
  const phoneProductId = `${ids}-phone-product`;

  // While the menu is open the page behind it does not scroll, and widening the window to the
  // desktop bar (1024 and up) closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const root = document.documentElement;
    const before = root.style.overflow;
    root.style.overflow = "hidden";
    const desktop = window.matchMedia("(width >= 1024px)");
    const onWide = (event: MediaQueryListEvent) => {
      if (event.matches) dispatchPhone({ type: "close" });
    };
    desktop.addEventListener("change", onWide);
    return () => {
      root.style.overflow = before;
      desktop.removeEventListener("change", onWide);
    };
  }, [menuOpen]);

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

  // An arrow key on the closed button opens the menu first; focus moves once the items show.
  useEffect(() => {
    if (!productOpen || pendingFocus.current === null) return;
    productItems()[pendingFocus.current]?.focus();
    pendingFocus.current = null;
  }, [productOpen]);

  function productItems(): HTMLAnchorElement[] {
    const menu = productBox.current?.querySelector("ul");
    return menu ? [...menu.querySelectorAll("a")] : [];
  }

  function onProductKey(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      if (!productOpen) return;
      event.preventDefault();
      setProductOpen(false);
      productButton.current?.focus();
      return;
    }
    const items = productItems();
    const onButton = event.target === productButton.current;
    // Home and End move only inside the open menu; on the button they keep their usual job.
    if (onButton && (event.key === "Home" || event.key === "End")) return;
    if (!onButton && !productOpen) return;
    const current = event.target instanceof HTMLAnchorElement ? items.indexOf(event.target) : -1;
    const next = productMenuFocus(event.key, current, items.length);
    if (next === null) return;
    event.preventDefault();
    if (productOpen) {
      items[next]?.focus();
    } else {
      pendingFocus.current = next;
      setProductOpen(true);
    }
  }

  function onMenuKey(event: KeyboardEvent<HTMLElement>) {
    if (event.key !== "Escape" || !menuOpen) return;
    event.preventDefault();
    dispatchPhone({ type: "key", key: event.key });
    menuButton.current?.focus();
  }

  const closeMenu = () => dispatchPhone({ type: "close" });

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
        {text.tryForFree}
      </Link>
    </>
  );

  return (
    <header className={styles.header} data-menu-open={menuOpen} onKeyDown={onMenuKey}>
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

        {/* Folded bar (under 1024): Get started next to the menu button. Signed in, the menu
            holds Go to dashboard instead. */}
        {!signedIn && (
          <Link className={styles.barCta} href={getStartedPath()} onClick={closeMenu}>
            {text.tryForFree}
          </Link>
        )}

        <button
          ref={menuButton}
          type="button"
          className={styles.menuButton}
          aria-expanded={menuOpen}
          aria-controls={phoneMenuId}
          aria-label={menuOpen ? text.closeMenu : text.openMenu}
          onClick={() => dispatchPhone({ type: "toggle" })}
        >
          {/* Three lines that turn into the X (CSS only). */}
          <span className={styles.menuIcon} aria-hidden="true">
            <span className={styles.menuLine} />
            <span className={styles.menuLine} />
            <span className={styles.menuLine} />
          </span>
        </button>
      </nav>

      {/* Phones and tablets: a full-screen panel under the bar. Closed, it stays in the page but
          is invisible and inert, so it can fade out. */}
      <div id={phoneMenuId} className={styles.phoneMenu} data-open={menuOpen} inert={!menuOpen}>
        <ul className={styles.phoneList}>
          <li className={styles.phoneRow} style={rowOrder(0)}>
            <button
              type="button"
              className={`${styles.phoneLink} ${styles.phoneProductButton} ${current === "product" ? styles.current : ""}`}
              aria-expanded={phone.productOpen}
              aria-controls={phoneProductId}
              onClick={() => dispatchPhone({ type: "toggleProduct" })}
            >
              {text.product}
              <FieldIcon name="chevronDown" className={styles.chevron} />
            </button>
            {/* Opens inline and pushes the rows below down. */}
            <div
              id={phoneProductId}
              className={styles.phoneProducts}
              data-open={phone.productOpen}
              inert={!phone.productOpen}
            >
              <ul className={styles.phoneProductList}>
                {text.productItems.map((item) => (
                  <li key={item.key}>
                    <Link
                      className={styles.phoneProduct}
                      href={productPath(item.key)}
                      onClick={closeMenu}
                    >
                      <span className={styles.phoneProductLabel}>{item.label}</span>
                      <span className={styles.phoneProductLine}>{item.line}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </li>
          <li className={styles.phoneRow} style={rowOrder(1)}>
            <Link
              className={`${styles.phoneLink} ${current === "howItWorks" ? styles.current : ""}`}
              href={MARKETING_PATHS.howItWorks}
              aria-current={currentPage(current === "howItWorks")}
              onClick={closeMenu}
            >
              {text.howItWorks}
            </Link>
          </li>
          <li className={styles.phoneRow} style={rowOrder(2)}>
            <Link
              className={`${styles.phoneLink} ${current === "pricing" ? styles.current : ""}`}
              href={MARKETING_PATHS.pricing}
              aria-current={currentPage(current === "pricing")}
              onClick={closeMenu}
            >
              {text.pricing}
            </Link>
          </li>
          <li className={styles.phoneRow} style={rowOrder(3)}>
            {/* A plain row, not a button. */}
            <Link
              className={styles.phoneLink}
              href={signedIn ? DASHBOARD_PATH : logInPath()}
              onClick={closeMenu}
            >
              {signedIn ? text.goToDashboard : text.logIn}
            </Link>
          </li>
        </ul>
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
