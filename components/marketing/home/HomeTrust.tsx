"use client";

import { useEffect, useReducer, useRef } from "react";
import { getContent } from "../../../lib/content";
import { loadGsap } from "../../../lib/marketing/gsap";
import { onceHalfVisible } from "../../../lib/marketing/motion";
import {
  TRUST_WAITING,
  TRUST_FINISHED,
  isTyping,
  pillKey,
  trustReducer,
  typedPillText,
  type TrustCard,
  type TrustState,
} from "../../../lib/marketing/trust";
import {
  TRUST_CARD_ATTRIBUTE,
  TRUST_PILL_ATTRIBUTE,
  playTrust,
  type TrustTimeline,
} from "../../../lib/marketing/trust-timeline";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import styles from "./HomeTrust.module.css";

const text = getContent("marketing/home").trust;

/**
 * G1 Trust section: the statement, three cards (Honest feedback, Real fixes, Nothing made up)
 * and the line under them (G1 notes, "Trust section"). Plays once when about half visible: the
 * cards fade and slide up 150ms apart, then the pills in each come one after another, with a
 * line struck through and a rewrite typed in. GSAP loads only when it starts. Reduced motion and
 * no JavaScript show it finished.
 */
export function HomeTrust() {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(trustReducer, TRUST_WAITING);
  const started = useRef(false);

  useEffect(() => {
    const element = box.current;
    if (element === null || reduced || started.current) return;
    let stopped = false;
    let timeline: TrustTimeline | undefined;
    const stopWatching = onceHalfVisible(element, () => {
      started.current = true;
      loadGsap().then(
        (gsap) => {
          if (stopped) return;
          dispatch({ type: "start" });
          timeline = playTrust(gsap, element, dispatch);
        },
        // Without GSAP there is nothing to play: show it finished, as with reduced motion.
        () => {
          if (!stopped) dispatch({ type: "finish" });
        },
      );
    });
    return () => {
      stopped = true;
      stopWatching();
      // Stopped after it started: everything to rest and drawn finished, never left half faded.
      timeline?.progress(1, true).kill();
      if (started.current) dispatch({ type: "finish" });
    };
  }, [reduced]);

  return (
    <MarketingSection title={text.title} centred>
      <div ref={box}>
        <TrustCards state={reduced ? TRUST_FINISHED : state} />
        <p className={styles.note}>{text.note}</p>
      </div>
    </MarketingSection>
  );
}

/** The three cards in a given state; exported so the tests can draw any point of the play. */
export function TrustCards({ state }: { state: TrustState }) {
  const shown = state.phase === "done" ? "shown" : "waiting";
  return (
    <ul className={styles.cards}>
      {text.cards.map((card) => (
        <li
          key={card.key}
          className={styles.card}
          data-reveal={shown}
          {...{ [TRUST_CARD_ATTRIBUTE]: card.key }}
        >
          <Preview card={card} state={state} shown={shown} />
          <div className={styles.body}>
            <h3 className={styles.cardTitle}>{card.title}</h3>
            <p className={styles.cardLine}>{card.line}</p>
            {/* One short sentence per card for screen readers; the pills are a picture. */}
            <p className={motion.visuallyHidden}>{card.summary}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function Preview({
  card,
  state,
  shown,
}: {
  card: TrustCard;
  state: TrustState;
  shown: "shown" | "waiting";
}) {
  return (
    <div className={styles.preview} aria-hidden="true">
      {card.pills.map((pill, index) => {
        const key = pillKey(card.key, index);
        return (
          <span
            key={key}
            className={styles.pill}
            data-tone={pill.tone}
            data-reveal={shown}
            data-struck={pill.struck ? String(state.struck.includes(key)) : undefined}
            {...{ [TRUST_PILL_ATTRIBUTE]: key }}
          >
            <span className={styles.dot} />
            {pill.typed ? (
              <span className={motion.typed}>
                {/* The full text holds the final size, so nothing moves while it types. */}
                <span className={motion.ghost} data-typing-ghost>
                  {pill.text}
                </span>
                <span className={motion.typedText}>
                  {typedPillText(state)}
                  {isTyping(state) ? <span className={motion.caret} /> : null}
                </span>
              </span>
            ) : (
              <span className={styles.pillText}>{pill.text}</span>
            )}
          </span>
        );
      })}
    </div>
  );
}
