"use client";

import { useId, type CSSProperties, type FocusEvent, type KeyboardEvent } from "react";
import { getContent } from "../../lib/content";
import styles from "./general/GeneralLevel.module.css";
import { nextTab } from "./home/hero-tabs";

const { level: text } = getContent("marketing/general-analysis");
const PLACES = text.levels.map((_, index) => index);

/**
 * The four-way career level switch: the dark pill slides to the picked level (G2 "Scored for your
 * level", G11 section 01). With `tabs` it changes a panel and is a tab list; without, it is only a
 * choice, so it is a radio group.
 */
export function LevelSwitch({
  index,
  onPick,
  tabs,
  highlight = false,
  onFocus,
  onBlur,
}: {
  index: number;
  onPick: (index: number) => void;
  tabs?: { tabId: (index: number) => string; panelId: string };
  /** The one soft highlight on the picked level. */
  highlight?: boolean;
  onFocus?: (event: FocusEvent<HTMLDivElement>) => void;
  onBlur?: () => void;
}) {
  const ids = useId();
  const idOf = (place: number) => tabs?.tabId(place) ?? `${ids}-level-${place}`;
  const pill: CSSProperties & Record<"--level", number> = { "--level": index };

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(PLACES, index, event.key);
    if (next === undefined) return;
    event.preventDefault();
    onPick(next);
    document.getElementById(idOf(next))?.focus();
  }

  return (
    <div
      className={styles.switch}
      style={pill}
      role={tabs ? "tablist" : "radiogroup"}
      aria-label={text.switchLabel}
      data-highlight={highlight}
      onKeyDown={onKeyDown}
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {text.levels.map((item, place) => {
        const picked = place === index;
        const role = tabs
          ? { role: "tab", "aria-selected": picked, "aria-controls": tabs.panelId }
          : { role: "radio", "aria-checked": picked };
        return (
          <button
            key={item.key}
            id={idOf(place)}
            type="button"
            className={styles.level}
            tabIndex={picked ? 0 : -1}
            onClick={() => onPick(place)}
            {...role}
          >
            {item.name}
          </button>
        );
      })}
    </div>
  );
}
