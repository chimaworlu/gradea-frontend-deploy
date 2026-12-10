"use client";

import { useEffect, useRef, type MouseEvent } from "react";
import { getContent } from "../../../lib/content";
import styles from "./HowHero.module.css";

const { pills, pillsLabel } = getContent("marketing/how-it-works").hero;

/**
 * The ten numbered pills: plain links to each section, so they work without JavaScript. Where the
 * row is wider than its space it scrolls inside itself, and keeps the active pill in sight without
 * moving the page.
 */
export function HowPills({
  active,
  slim = false,
  reduced,
  onPick,
}: {
  active: string | undefined;
  slim?: boolean;
  reduced: boolean;
  onPick: (id: string) => void;
}) {
  const row = useRef<HTMLUListElement>(null);

  useEffect(() => {
    const list = row.current;
    const pill = list?.querySelector('[aria-current="location"]');
    if (!list || !pill || list.scrollWidth <= list.clientWidth) return;
    const box = list.getBoundingClientRect();
    const spot = pill.getBoundingClientRect();
    list.scrollBy({
      left: spot.left + spot.width / 2 - (box.left + box.width / 2),
      behavior: reduced ? "instant" : "smooth",
    });
  }, [active, reduced]);

  function onClick(event: MouseEvent<HTMLAnchorElement>, id: string) {
    // A new tab or window is the browser's own business.
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onPick(id);
  }

  return (
    <nav aria-label={pillsLabel}>
      <ul ref={row} className={styles.pills} data-slim={slim}>
        {pills.map((pill) => (
          <li key={pill.id}>
            <a
              href={`#${pill.id}`}
              className={styles.pill}
              aria-current={pill.id === active ? "location" : undefined}
              onClick={(event) => onClick(event, pill.id)}
            >
              <span className={styles.number}>{pill.number}</span>
              {pill.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
