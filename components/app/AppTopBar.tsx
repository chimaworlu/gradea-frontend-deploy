"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LOGIN_PATH, problemMessage } from "../../lib/auth/forms";
import { BILLING_PATH } from "../../lib/billing-account";
import { avatarInitial, menuStep, signOut, type MenuEvent } from "../../lib/auth/session";
import { getContent } from "../../lib/content";
import { DASHBOARD_PATH } from "../../lib/dashboard";
import { HISTORY_PATH } from "../../lib/history";
import { PROFILE_PATH } from "../../lib/profile";
import { UPLOAD_PATH } from "../../lib/scan/upload";
import type { Viewer } from "../../lib/scan/upload";
import styles from "./AppTopBar.module.css";
import { MenuPanel, menuErrorClass, type MenuEntry } from "./MenuPanel";

/**
 * S2 App top bar, shared by the upload, processing and results screens: the logo on the left;
 * on the right "Log in" for a guest, or the avatar and its account menu once signed in. Nothing
 * shows on the right while the session is still being checked.
 *
 * Two looks (app-nav dev notes, 13 Dec): "default" is the white bar, kept by every screen that
 * shows the results layout or sits over it; "plain" has no fill, so the bar sits on the page's
 * Warm Paper, with a hairline along the bottom edge only, for screens that stand alone. The
 * contents, sizes and menus are the same in both.
 */
export function AppTopBar({
  viewer,
  afterLogo,
  beforeAccount,
  proTag = false,
  variant = "default",
}: {
  viewer: Viewer | undefined;
  /** Results only: the General / Job-specific switch (B3 and C1 "modeSwitch"). */
  afterLogo?: ReactNode;
  /** Results only: the Re-score button. */
  beforeAccount?: ReactNode;
  /** Results, PRO: on phones the top bar has no PRO chip, so the menu shows a PRO tag. */
  proTag?: boolean;
  /** "plain" for the stand-alone screens; the white "default" bar otherwise. */
  variant?: TopBarVariant;
}) {
  const text = getContent("shared/account-menu");
  const classes = [
    styles.topBar,
    afterLogo === undefined || afterLogo === null ? "" : styles.withSwitch,
    beforeAccount === undefined || beforeAccount === null ? "" : styles.withButton,
    variant === "plain" ? styles.plain : "",
  ];
  return (
    <header className={classes.filter(Boolean).join(" ")} data-look={variant}>
      <div className={styles.side}>
        {/* Logo / Lockup, used exactly as exported (never redrawn). */}
        <Image
          className={styles.logo}
          src="/brand/gradea-logo-light.svg"
          alt={text.topBar.logoAlt}
          width={107}
          height={32}
          priority
        />
        {afterLogo}
      </div>
      <div className={styles.side}>
        {beforeAccount}
        {viewer?.kind === "guest" ? (
          <Link className={styles.logIn} href={LOGIN_PATH}>
            {text.topBar.logIn}
          </Link>
        ) : null}
        {viewer?.kind === "signedIn" ? (
          <AccountMenu email={viewer.user.email} proTag={proTag} />
        ) : null}
      </div>
    </header>
  );
}

export type TopBarVariant = "default" | "plain";

/** Where each account menu entry goes. */
export const ACCOUNT_MENU_PATHS = {
  dashboard: DASHBOARD_PATH,
  history: HISTORY_PATH,
  profile: PROFILE_PATH,
  billing: BILLING_PATH,
} as const;

/**
 * The avatar and its menu (B3 "Avatar menu"): the email, then Dashboard, History, Profile and
 * Billing, then Sign out. Billing goes to F6 for everyone signed in (Build Plan Phase 7); a person
 * with no plan sees F6's Free state (F9 notes). The email is shown to its owner only, never logged.
 */
export function AccountMenu({
  email,
  initiallyOpen = false,
  proTag = false,
}: {
  email: string;
  initiallyOpen?: boolean;
  /** PRO on the results pages: a PRO tag next to the email, on phones only. */
  proTag?: boolean;
}) {
  const text = getContent("shared/account-menu");
  const errors = getContent("shared/errors");
  const [open, setOpen] = useState(initiallyOpen);
  const [signingOut, setSigningOut] = useState(false);
  const [error, setError] = useState<string | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const avatar = useRef<HTMLButtonElement>(null);
  const menuId = "account-menu";

  function step(event: MenuEvent) {
    const next = menuStep({ open }, event);
    setOpen(next.open);
    if (next.focusAvatar) avatar.current?.focus();
  }

  // A press anywhere else closes it.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  // In the design's order and icons.
  const entries: MenuEntry[] = [
    {
      key: "dashboard",
      label: text.menu.dashboard,
      icon: "layoutDashboard",
      enabled: true,
      onSelect: () => window.location.assign(ACCOUNT_MENU_PATHS.dashboard),
    },
    {
      key: "history",
      label: text.menu.history,
      icon: "history",
      enabled: true,
      onSelect: () => window.location.assign(ACCOUNT_MENU_PATHS.history),
    },
    {
      key: "profile",
      label: text.menu.profile,
      icon: "user",
      enabled: true,
      onSelect: () => window.location.assign(ACCOUNT_MENU_PATHS.profile),
    },
    {
      key: "billing",
      label: text.menu.billing,
      icon: "creditCard",
      enabled: true,
      onSelect: () => window.location.assign(ACCOUNT_MENU_PATHS.billing),
    },
    {
      key: "signOut",
      label: signingOut ? text.menu.signOut.loading : text.menu.signOut.default,
      icon: "logOut",
      enabled: true,
      busy: signingOut,
      dividerBefore: true,
      onSelect: () => void onSignOut(),
    },
  ];

  async function onSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setError(undefined);
    const result = await signOut((path) => window.location.assign(path));
    if (result.kind === "ok") return;
    // Still signed in: say so, and stay.
    setSigningOut(false);
    setError(result.kind === "network" ? errors.network : problemMessage(result.code));
  }

  return (
    <div className={styles.account} ref={root}>
      <button
        ref={avatar}
        type="button"
        className={styles.avatar}
        aria-label={text.avatar.label}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => step("toggle")}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span aria-hidden="true">{avatarInitial(email)}</span>
      </button>
      <MenuPanel
        id={menuId}
        label={text.menu.label}
        open={open}
        entries={entries}
        header={
          proTag ? (
            <span className={styles.menuHeader}>
              <span className={styles.menuEmail}>{email}</span>
              <span className={styles.proTag}>{text.proTag}</span>
            </span>
          ) : (
            email
          )
        }
        className={styles.menu}
        onClose={(focusButton) => step(focusButton ? "escape" : "tabAway")}
        footer={
          <p className={menuErrorClass} role="alert">
            {error ?? ""}
          </p>
        }
      />
    </div>
  );
}

/**
 * The small "Scan a CV" button before the avatar on the signed-in pages (F1, F2, F5). Primary on
 * the Dashboard; secondary on pages with their own main button (Profile's Save, History), so
 * the two never compete (one primary button per section, design-system-rules section 6).
 */
export function ScanCvButton({ variant = "primary" }: { variant?: "primary" | "secondary" }) {
  const text = getContent("shared/account-menu");
  return (
    <Link
      className={`${styles.scanCv} ${variant === "secondary" ? styles.scanCvSecondary : ""}`}
      data-variant={variant}
      href={UPLOAD_PATH}
    >
      {text.topBar.scanCv}
    </Link>
  );
}
