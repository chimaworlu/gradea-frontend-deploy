import type { KeyboardEvent } from "react";
import { getContent } from "../../../lib/content";
import { HERO_MODES, entranceOrder, nextTab, type HeroMode } from "./hero-tabs";
import styles from "./HomeHero.module.css";

/**
 * The hero's General / Job-specific switch, a tab list. Still on load; the pale block slides to
 * the picked tab (CSS, from data-mode), or is there at once with reduced motion.
 */
export function HeroModeToggle({
  mode,
  onModeChange,
  tabId,
  panelId,
  order,
}: {
  mode: HeroMode;
  onModeChange: (mode: HeroMode) => void;
  tabId: (mode: HeroMode) => string;
  panelId: string;
  order: number;
}) {
  const text = getContent("marketing/home").hero;

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(HERO_MODES, mode, event.key);
    if (next === undefined) return;
    event.preventDefault();
    onModeChange(next);
    document.getElementById(tabId(next))?.focus();
  }

  return (
    <div
      className={`${styles.modes} ${styles.follow}`}
      style={entranceOrder(order)}
      role="tablist"
      aria-label={text.modeLabel}
      data-mode={mode}
      onKeyDown={onKeyDown}
    >
      {HERO_MODES.map((value) => (
        <button
          key={value}
          id={tabId(value)}
          type="button"
          role="tab"
          className={styles.mode}
          aria-selected={mode === value}
          aria-controls={panelId}
          tabIndex={mode === value ? 0 : -1}
          onClick={() => onModeChange(value)}
        >
          {text.modes[value]}
        </button>
      ))}
    </div>
  );
}
