"use client";

import Link from "next/link";
import { useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from "react";
import { FREE_OPEN, type FreePointer } from "../../lib/marketing/free-demo";
import { MARKETING_PATHS } from "../../lib/marketing/links";
import { useSequence } from "../../lib/marketing/use-sequence";
import { FieldIcon } from "../icons/FieldIcon";
import { DemoPointer } from "./DemoPointer";
import motion from "./motion.module.css";
import { TypedText } from "./Typing";
import styles from "./general/GeneralFree.module.css";

/**
 * The parts of "What Free shows" that General Analysis and Smart Target share: a list with the
 * lowest row open and the others locked, the pane beside it, and the demo that plays once and
 * ends with the picture's pointer trying a locked row.
 *
 * Everything in it is made-up sample text. Locked rows hold placeholders only: nothing locked is
 * hidden with CSS, because it is not there (AGENTS.md, core non-negotiable 3).
 */
export function useFreeDemo<F extends { open: number; pointer: FreePointer }>(
  totalMs: number,
  frameAt: (ms: number) => F,
) {
  const panel = useRef<HTMLDivElement>(null);
  const { ms, waiting, finish } = useSequence(panel, totalMs);
  const [picked, setPicked] = useState(FREE_OPEN);
  const frame = frameAt(ms);
  // The sequence decides while it plays; it ends on the open row, then the visitor's pick.
  const open = frame.open === FREE_OPEN ? picked : frame.open;

  /** Any click in the panel stops the demo where it is; a click on a row then opens it. */
  function stop() {
    setPicked(open);
    finish();
  }

  return { panel, frame, open, reveal: waiting ? "waiting" : "shown", stop, pick: setPicked };
}

export interface FreeRow {
  key: string;
  name: string;
  detail: string;
  value: ReactNode;
  lowest: boolean;
}

export function FreePanel({
  panel,
  head,
  listLabel,
  lockedLabel,
  rows,
  open,
  pointer,
  onStop,
  onPick,
  openView,
  lockedView,
}: {
  panel: RefObject<HTMLDivElement | null>;
  head: { label: string; note: string };
  listLabel: string;
  lockedLabel: string;
  rows: readonly FreeRow[];
  open: number;
  pointer: FreePointer;
  onStop: () => void;
  onPick: (index: number) => void;
  openView: ReactNode;
  lockedView: ReactNode;
}) {
  const paneId = useId();
  const lane: CSSProperties & Record<"--row", number> = { "--row": pointer.row };
  const isOpen = open === FREE_OPEN;
  return (
    <div ref={panel} className={styles.panel} onClickCapture={onStop}>
      <div className={styles.side}>
        <div className={styles.sideHead}>
          <p className={styles.label}>{head.label}</p>
          <p>{head.note}</p>
        </div>
        <div className={styles.listBox}>
          <ul className={styles.list} aria-label={listLabel}>
            {rows.map((row, index) => (
              <li key={row.key}>
                <button
                  type="button"
                  className={styles.category}
                  aria-pressed={index === open}
                  aria-controls={paneId}
                  data-lowest={row.lowest}
                  onClick={() => onPick(index)}
                >
                  <span className={styles.categoryText}>
                    <span className={styles.categoryName}>{row.name}</span>
                    <span className={styles.issues}>{row.detail}</span>
                  </span>
                  {row.value}
                  {index === FREE_OPEN ? null : (
                    <>
                      <span className={motion.visuallyHidden}>{lockedLabel}</span>
                      <FieldIcon name="lock" className={styles.lock} />
                    </>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div
            className={styles.pointerLane}
            style={lane}
            data-shown={pointer.shown}
            aria-hidden="true"
          >
            <span className={styles.pointerSpot} data-pressed={pointer.pressed}>
              <DemoPointer className={styles.pointer ?? ""} />
            </span>
          </div>
        </div>
      </div>

      {/* Both views share one spot, so the panel keeps its size when they change places. */}
      <div id={paneId} className={styles.pane}>
        <div className={styles.view} data-shown={isOpen}>
          {openView}
        </div>
        <div className={styles.view} data-shown={!isOpen}>
          {lockedView}
        </div>
      </div>
    </div>
  );
}

export function PaneHead({ title, line }: { title: string; line: string }) {
  return (
    <>
      <h3 className={styles.paneTitle}>{title}</h3>
      <p className={styles.paneLine}>{line}</p>
    </>
  );
}

/** The open row's flagged lines; AutoFix sits on the first, once. */
export function FreeLines({
  lines,
  frames,
  autofix,
  highlight,
  reveal,
}: {
  lines: readonly { label: string; text: string; reason: string }[];
  frames: readonly { typedMs: number; reasonShown: boolean }[];
  autofix: { button: string; note: string };
  highlight: boolean;
  reveal: string;
}) {
  return (
    <ul className={styles.lines} data-reveal={reveal}>
      {lines.map((line, index) => (
        <li key={line.text} className={styles.flagged}>
          <div>
            <p className={styles.flagLabel}>{line.label}</p>
            <p className={styles.flagLine}>
              <TypedText text={line.text} typedMs={frames[index]?.typedMs ?? 0} />
            </p>
            <p className={styles.reason} data-shown={frames[index]?.reasonShown}>
              {line.reason}
            </p>
          </div>
          {index === 0 ? (
            // A picture of the app's button, not one to press.
            <div className={styles.autofix}>
              <span className={styles.autofixButton} data-highlight={highlight}>
                {autofix.button}
              </span>
              <span className={styles.autofixNote}>{autofix.note}</span>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

type BlurredLine = { label: string; text: string; reason: string };

/** Blurred placeholder lines with the Unlock link over them. */
export function FreeTeaser({
  lines,
  unlock,
  shown = true,
}: {
  lines: readonly BlurredLine[];
  unlock: string;
  shown?: boolean;
}) {
  return (
    <div className={styles.teaser} data-shown={shown}>
      <Blurred lines={lines} />
      <Link className={styles.unlock} href={MARKETING_PATHS.pricing}>
        <FieldIcon name="lock" className={styles.unlockIcon} />
        {unlock}
      </Link>
    </div>
  );
}

/** A locked row's pane: blurred placeholder lines under the card with Get PRO. */
export function FreeLocked({
  lines,
  text,
}: {
  lines: readonly BlurredLine[];
  text: { lockedTitle: string; lockedLine: string; getPro: string };
}) {
  return (
    <div className={styles.lockedBox}>
      <Blurred lines={lines} />
      <div className={styles.lockedCard}>
        <FieldIcon name="lock" className={styles.lockedIcon} />
        <p className={styles.lockedTitle}>{text.lockedTitle}</p>
        <p className={styles.lockedLine}>{text.lockedLine}</p>
        <Link className={styles.getPro} href={MARKETING_PATHS.pricing}>
          {text.getPro}
        </Link>
      </div>
    </div>
  );
}

function Blurred({ lines }: { lines: readonly BlurredLine[] }) {
  return (
    <div className={styles.blurred} aria-hidden="true">
      {lines.map((line) => (
        <div key={line.text}>
          <p className={styles.flagLabel}>{line.label}</p>
          <p className={styles.flagLine}>{line.text}</p>
          <p className={styles.reason}>{line.reason}</p>
        </div>
      ))}
    </div>
  );
}
