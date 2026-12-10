"use client";

import Link from "next/link";
import { useId, useRef, useState, type CSSProperties } from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import { FREE_MS, FREE_OPEN, freeFrame, type SampleCategory } from "../../../lib/marketing/general";
import { MARKETING_PATHS } from "../../../lib/marketing/links";
import { useSequence } from "../../../lib/marketing/use-sequence";
import { FieldIcon } from "../../icons/FieldIcon";
import { DemoPointer } from "../DemoPointer";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import { TypedText } from "../Typing";
import { ScoreForReaders } from "./SampleScore";
import styles from "./GeneralFree.module.css";

const { free: text, sample } = getContent("marketing/general-analysis");

function issues(count: number): string {
  return count === 1 ? text.oneIssue : fillPlaceholders(text.issues, { count });
}

/**
 * G2 What Free shows: the sample's four categories, the lowest open, the others locked (G2 notes).
 * Plays once when about half visible: the scores count, the open lines type, AutoFix is
 * highlighted once, then the picture's pointer clicks a locked category and comes back. Any click
 * stops that. Every category can be clicked at any time. Reduced motion: no demo, click only.
 *
 * Everything here is made-up sample text; no one's locked results are on the page.
 */
export function GeneralFree() {
  const panel = useRef<HTMLDivElement>(null);
  const paneId = useId();
  const { ms, waiting, finish } = useSequence(panel, FREE_MS);
  const [picked, setPicked] = useState(FREE_OPEN);
  const frame = freeFrame(ms);
  // The sequence decides while it plays; it ends on the open category, then the visitor's pick.
  const open = frame.open === FREE_OPEN ? picked : frame.open;
  const category = sample.categories[open];
  const isOpen = open === FREE_OPEN;
  const reveal = waiting ? "waiting" : "shown";

  /** Any click in the panel stops the demo where it is; a click on a category then opens it. */
  function stopDemo() {
    setPicked(open);
    finish();
  }

  const pointer: CSSProperties & Record<"--row", number> = { "--row": frame.pointer.row };

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <div ref={panel} className={styles.panel} onClickCapture={stopDemo}>
        <div className={styles.side}>
          <div className={styles.sideHead}>
            <p className={styles.label}>{sample.label}</p>
            <p>{sample.note}</p>
          </div>
          <div className={styles.listBox}>
            <ul className={styles.list} aria-label={text.listLabel}>
              {sample.categories.map((item, index) => (
                <li key={item.key}>
                  <button
                    type="button"
                    className={styles.category}
                    aria-pressed={index === open}
                    aria-controls={paneId}
                    data-lowest={item.lowest}
                    onClick={() => setPicked(index)}
                  >
                    <span className={styles.categoryText}>
                      <span className={styles.categoryName}>{item.name}</span>
                      <span className={styles.issues}>{issues(item.issues)}</span>
                    </span>
                    <ScoreForReaders score={item.score} />
                    <span className={styles.score} data-reveal={reveal} aria-hidden="true">
                      {frame.scores[index]}
                    </span>
                    {index === FREE_OPEN ? null : (
                      <>
                        <span className={motion.visuallyHidden}>{text.locked}</span>
                        <FieldIcon name="lock" className={styles.lock} />
                      </>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            <div
              className={styles.pointerLane}
              style={pointer}
              data-shown={frame.pointer.shown}
              aria-hidden="true"
            >
              <span className={styles.pointerSpot} data-pressed={frame.pointer.pressed}>
                <DemoPointer className={styles.pointer ?? ""} />
              </span>
            </div>
          </div>
        </div>

        {/* Both views share one spot, so the panel keeps its size when they change places. */}
        <div id={paneId} className={styles.pane}>
          <div className={styles.view} data-shown={isOpen}>
            <OpenView frame={frame} reveal={reveal} />
          </div>
          <div className={styles.view} data-shown={!isOpen}>
            {category === undefined ? null : <LockedView category={category} />}
          </div>
        </div>
      </div>
    </MarketingSection>
  );
}

function OpenView({ frame, reveal }: { frame: ReturnType<typeof freeFrame>; reveal: string }) {
  const category = sample.categories[FREE_OPEN];
  if (category === undefined) return null;
  return (
    <>
      <h3 className={styles.paneTitle}>{category.name}</h3>
      <p className={styles.paneLine}>
        {fillPlaceholders(text.openDetail, { score: category.score })}
      </p>
      <ul className={styles.lines} data-reveal={reveal}>
        {text.lines.map((line, index) => (
          <li key={line.text} className={styles.flagged}>
            <div>
              <p className={styles.flagLabel}>{text.flagged}</p>
              <p className={styles.flagLine}>
                <TypedText text={line.text} typedMs={frame.lines[index]?.typedMs ?? 0} />
              </p>
              <p className={styles.reason} data-shown={frame.lines[index]?.reasonShown}>
                {line.reason}
              </p>
            </div>
            {index === 0 ? (
              // A picture of the app's button, not one to press.
              <div className={styles.autofix}>
                <span className={styles.autofixButton} data-highlight={frame.highlight}>
                  {text.autofix}
                </span>
                <span className={styles.autofixNote}>{text.autofixNote}</span>
              </div>
            ) : null}
          </li>
        ))}
      </ul>
      <div className={styles.teaser}>
        <Blurred />
        <Link className={styles.unlock} href={MARKETING_PATHS.pricing}>
          <FieldIcon name="lock" className={styles.unlockIcon} />
          {text.unlock}
        </Link>
      </div>
    </>
  );
}

function LockedView({ category }: { category: SampleCategory }) {
  const detail = category.issues === 1 ? text.lockedDetailOne : text.lockedDetail;
  return (
    <>
      <h3 className={styles.paneTitle}>{category.name}</h3>
      <p className={styles.paneLine}>
        {fillPlaceholders(detail, { score: category.score, count: category.issues })}
      </p>
      <div className={styles.lockedBox}>
        <Blurred />
        <div className={styles.lockedCard}>
          <FieldIcon name="lock" className={styles.lockedIcon} />
          <p className={styles.lockedTitle}>{text.lockedTitle}</p>
          <p className={styles.lockedLine}>{text.lockedLine}</p>
          <Link className={styles.getPro} href={MARKETING_PATHS.pricing}>
            {text.getPro}
          </Link>
        </div>
      </div>
    </>
  );
}

/** Made-up lines, blurred: a picture of locked detail. */
function Blurred() {
  return (
    <div className={styles.blurred} aria-hidden="true">
      {text.blurred.map((line) => (
        <div key={line.text}>
          <p className={styles.flagLabel}>{text.flagged}</p>
          <p className={styles.flagLine}>{line.text}</p>
          <p className={styles.reason}>{line.reason}</p>
        </div>
      ))}
    </div>
  );
}
