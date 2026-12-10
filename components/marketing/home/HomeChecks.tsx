"use client";

import { useEffect, useReducer, useRef, type CSSProperties } from "react";
import { HOME_CHECKS_CARD_MS } from "../../../lib/config";
import { getContent } from "../../../lib/content";
import {
  CHECKS_INITIAL,
  checksCategory,
  checksReducer,
  checksView,
  previewParts,
  type ChecksPhase,
  type ChecksState,
} from "../../../lib/marketing/checks";
import { playChecksSwitch, type ChecksTimeline } from "../../../lib/marketing/checks-timeline";
import { loadGsap } from "../../../lib/marketing/gsap";
import { onceHalfVisible } from "../../../lib/marketing/motion";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { FieldIcon } from "../../icons/FieldIcon";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import styles from "./HomeChecks.module.css";

const text = getContent("marketing/home").checks;

/** The open card's bar takes this long; when it ends the next card opens. */
const BAR_STYLE: CSSProperties = { animationDuration: `${HOME_CHECKS_CARD_MS}ms` };

/**
 * G1 What Gradea checks: four text-only cards on the left and a preview on the right that changes
 * with the open card (G1 notes, "What Gradea checks"). The first card is open on load. Once about
 * half visible, the open card's bar fills over about 6 seconds and the next card opens by itself,
 * looping; a click opens a card at once and restarts the bar from there. Each switch plays the
 * preview in (GSAP, loaded only then). Reduced motion: no bar, no auto-advance, click only. On
 * phones the preview sits inside the open card.
 */
export function HomeChecks({ initial = CHECKS_INITIAL }: { initial?: ChecksState }) {
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(checksReducer, initial);
  const view = checksView(state, reduced);
  const box = useRef<HTMLDivElement>(null);

  // Starts when about half visible (never with reduced motion: click only).
  const running = state.running;
  useEffect(() => {
    const element = box.current;
    if (element === null || reduced || running) return;
    return onceHalfVisible(element, () => dispatch({ type: "start" }));
  }, [reduced, running]);

  // One preview switch at a time: a new one stops the one before.
  const { reveal, leave, open } = state;
  useEffect(() => {
    if (reduced || reveal === 0) return;
    let stopped = false;
    let timeline: ChecksTimeline | undefined;
    loadGsap().then(
      (gsap) => {
        if (!stopped) timeline = playChecksSwitch(gsap, open, leave, dispatch);
      },
      // Without GSAP there is nothing to play: show the open card in full.
      () => {
        if (!stopped) dispatch({ type: "settle" });
      },
    );
    return () => {
      stopped = true;
      timeline?.kill();
    };
  }, [reduced, reveal, leave, open]);

  const preview = (
    <Preview
      index={view.shown}
      phase={view.phase}
      count={view.count}
      step={view.step}
      waiting={!state.running && !reduced}
    />
  );

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <div ref={box} className={styles.layout}>
        <ul className={styles.list}>
          {text.categories.map((category, index) => {
            const isOpen = index === state.open;
            return (
              <li key={category.key} className={styles.card} data-open={isOpen}>
                <button
                  type="button"
                  className={styles.cardButton}
                  aria-expanded={isOpen}
                  onClick={() => dispatch({ type: "open", index, reduced })}
                >
                  <span>{category.name}</span>
                  <FieldIcon
                    name={isOpen ? "chevronDown" : "chevronRight"}
                    className={styles.chevron}
                  />
                </button>
                {isOpen ? (
                  <div className={styles.cardBody}>
                    <p className={styles.cardLine}>{category.line}</p>
                    {reduced ? null : (
                      <span className={styles.bar}>
                        <span
                          key={state.bar}
                          className={styles.barFill}
                          data-running={state.running}
                          style={BAR_STYLE}
                          onAnimationEnd={() => dispatch({ type: "advance" })}
                        />
                      </span>
                    )}
                    <div className={styles.phonePreview}>{preview}</div>
                  </div>
                ) : null}
              </li>
            );
          })}
        </ul>
        <div className={styles.desktopPreview}>{preview}</div>
      </div>
    </MarketingSection>
  );
}

/** The preview for one card at one point of its switch. */
function Preview({
  index,
  phase,
  count,
  step,
  waiting,
}: {
  index: number;
  phase: ChecksPhase;
  count: number;
  step: number;
  waiting: boolean;
}) {
  const category = checksCategory(index);
  const parts = previewParts(step, category.lines.length);
  return (
    <div className={styles.preview} data-phase={phase} data-reveal={waiting ? "waiting" : "shown"}>
      <div className={styles.previewHead}>
        <p className={styles.previewName}>{category.name}</p>
        <p className={styles.previewScore} data-tone={category.tone}>
          <span className={styles.scoreNumber}>{count}</span>{" "}
          <span className={styles.outOf}>{text.outOf}</span>
        </p>
      </div>
      <ul className={styles.lines}>
        {category.lines.map((line, lineIndex) => {
          const flagged = line.tag !== "";
          return (
            <li
              key={line.text}
              className={styles.line}
              data-kind={flagged ? "flagged" : "strong"}
              data-shown={parts.lineShown(lineIndex)}
              data-flag={flagged && parts.flagShown}
            >
              <FieldIcon name={flagged ? "flag" : "check"} className={styles.lineIcon} />
              <span>
                <span className={motion.visuallyHidden}>
                  {flagged ? text.flaggedLabel : text.strongLabel}{" "}
                </span>
                {line.text}
              </span>
              {flagged ? <span className={styles.tag}>{line.tag}</span> : null}
            </li>
          );
        })}
      </ul>
      <p className={styles.note} data-shown={parts.noteShown}>
        {text.note}
      </p>
    </div>
  );
}
