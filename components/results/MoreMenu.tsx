"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { getContent } from "../../lib/content";
import { DASHBOARD_PATH } from "../../lib/dashboard";
import { usePhone } from "../../lib/use-phone";
import { MenuPanel, type MenuEntry } from "../app/MenuPanel";
import { FieldIcon } from "../icons/FieldIcon";
import uploadStyles from "../scan/upload.module.css";
import styles from "./more.module.css";

/**
 * The "..." button in the results top bar and its menu (B8 "More menu", PRD FR-28), on the menu
 * shared with the avatar menu. Dashboard opens F1; Download CV starts the B8 download, and is
 * shown switched off where the page gives it none; Feedback opens D4. On a saved copy (F4) there
 * is no Dashboard row: "Back to Dashboard" is already in the top bar. For Free on a phone, Get PRO comes first and
 * opens B7: the bar has no room for its own Get PRO button there.
 */
export function MoreMenu({
  onFeedback,
  onDownload,
  showDashboard = true,
  onGetPro,
  button,
  initiallyOpen = false,
}: {
  onFeedback: () => void;
  /** Starts the B8 download of this scan; without it, Download CV is switched off. */
  onDownload?: () => void;
  /** False on a saved copy (F4 dev notes). */
  showDashboard?: boolean;
  /** Free only: opens B7 from the "..." button, which gets focus back when B7 closes. */
  onGetPro?: (opener: HTMLButtonElement) => void;
  /** The "..." button, so the page can put focus back on it after the Feedback popup. */
  button: RefObject<HTMLButtonElement | null>;
  initiallyOpen?: boolean;
}) {
  const text = getContent("app/rescore").topBar.more;
  const [open, setOpen] = useState(initiallyOpen);
  const root = useRef<HTMLDivElement>(null);
  const menuId = "more-menu";
  const phone = usePhone();

  // A press anywhere else closes it.
  useEffect(() => {
    if (!open) return undefined;
    const outside = (event: PointerEvent) => {
      if (event.target instanceof Node && !root.current?.contains(event.target)) setOpen(false);
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);

  const getPro: MenuEntry[] =
    onGetPro !== undefined && phone
      ? [
          {
            key: "getPro",
            label: getContent("app/rescore").topBar.getPro,
            icon: "lock",
            enabled: true,
            onSelect: () => {
              setOpen(false);
              if (button.current !== null) onGetPro(button.current);
            },
          },
        ]
      : [];

  const dashboard: MenuEntry[] = showDashboard
    ? [
        {
          key: "dashboard",
          label: text.dashboard,
          icon: "layoutDashboard",
          enabled: true,
          onSelect: () => {
            setOpen(false);
            window.location.assign(DASHBOARD_PATH);
          },
        },
      ]
    : [];

  const entries: MenuEntry[] = [
    ...getPro,
    ...dashboard,
    {
      key: "download",
      label: text.download,
      icon: "download",
      enabled: onDownload !== undefined,
      onSelect: () => {
        // The menu closes and B8 Generating takes over (B8 dev notes).
        setOpen(false);
        onDownload?.();
      },
    },
    {
      key: "feedback",
      label: text.feedback,
      icon: "messageSquare",
      enabled: true,
      onSelect: () => {
        setOpen(false);
        onFeedback();
      },
    },
  ];

  return (
    <div className={styles.more} ref={root}>
      <button
        ref={button}
        type="button"
        className={`${uploadStyles.switchOption} ${styles.moreButton}`}
        aria-label={text.button}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" && !open) {
            event.preventDefault();
            setOpen(true);
          }
        }}
      >
        <FieldIcon name="moreHorizontal" />
      </button>
      <MenuPanel
        id={menuId}
        label={text.menuLabel}
        open={open}
        entries={entries}
        className={styles.menu}
        onClose={(focusButton) => {
          setOpen(false);
          if (focusButton) button.current?.focus();
        }}
      />
    </div>
  );
}
