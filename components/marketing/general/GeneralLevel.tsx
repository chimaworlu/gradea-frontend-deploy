"use client";

import {
  useEffect,
  useId,
  useReducer,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { GENERAL_COUNT_MS, GENERAL_LEVEL_MS } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import {
  LEVEL_INITIAL,
  levelAt,
  levelReducer,
  levelScores,
  type LevelScores,
} from "../../../lib/marketing/general";
import { loadGsap, type Gsap } from "../../../lib/marketing/gsap";
import { onceHalfVisible } from "../../../lib/marketing/motion";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { nextTab } from "../home/hero-tabs";
import { MarketingSection, SectionTitle } from "../MarketingShell";
import { ScoreForReaders } from "./SampleScore";
import styles from "./GeneralLevel.module.css";

const { level: text, sample } = getContent("marketing/general-analysis");
const PLACES = text.levels.map((_, index) => index);

function isScoreKey(key: string): key is keyof LevelScores {
  return key in LEVEL_INITIAL.from;
}

/** Brevity and ATS score the same at every level, and say so. */
function sameAtEveryLevel(key: keyof LevelScores): boolean {
  return text.levels.every((level) => level.scores[key] === levelAt(0).scores[key]);
}

/**
 * G2 Scored for your level: a four-way level switch and the same sample CV scored for each (G2
 * notes). From when it is about half visible it moves on every 4 seconds, round and round; the
 * dark pill slides and Impact and Leadership count to their new values. Picking a level goes there
 * and restarts the timer. It waits while a keyboard user is on the switch. Reduced motion: click
 * only, values change at once.
 */
export function GeneralLevel() {
  const box = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const ids = useId();
  const [state, dispatch] = useReducer(levelReducer, LEVEL_INITIAL);
  const [gsap, setGsap] = useState<Gsap | undefined>(undefined);
  const [held, setHeld] = useState(false);
  const scores = levelScores(state);
  const tabId = (index: number) => `${ids}-level-${index}`;

  // Starts when about half visible. Without GSAP it stays a switch to click.
  useEffect(() => {
    const element = box.current;
    if (element === null || reduced) return;
    let left = false;
    const stopWatching = onceHalfVisible(element, () => {
      loadGsap().then(
        (loaded) => {
          if (!left) setGsap(loaded);
        },
        () => setGsap(undefined),
      );
    });
    return () => {
      left = true;
      stopWatching();
    };
  }, [reduced]);

  // Each pick counts to its values once.
  const { run } = state;
  useEffect(() => {
    if (gsap === undefined || reduced || run === 0) return;
    const clock = { share: 0 };
    const tween = gsap.to(clock, {
      share: 1,
      duration: GENERAL_COUNT_MS / 1000,
      ease: "power2.out",
      onUpdate: () => dispatch({ type: "count", share: clock.share }),
    });
    return () => {
      tween.kill();
    };
  }, [gsap, reduced, run]);

  // Then the next level, 4 seconds after the last pick.
  useEffect(() => {
    if (gsap === undefined || reduced || held) return;
    const next = gsap.delayedCall(GENERAL_LEVEL_MS / 1000, () => dispatch({ type: "next" }));
    return () => {
      next.kill();
    };
  }, [gsap, reduced, held, run]);

  function pick(index: number) {
    dispatch({ type: "pick", index, instant: reduced || gsap === undefined });
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(PLACES, state.index, event.key);
    if (next === undefined) return;
    event.preventDefault();
    pick(next);
    document.getElementById(tabId(next))?.focus();
  }

  const pill: CSSProperties & Record<"--level", number> = { "--level": state.index };
  const current = levelAt(state.index);
  const lowest = Math.min(...Object.values(scores));

  return (
    <MarketingSection label={text.title}>
      <div ref={box} className={styles.layout}>
        <div>
          <SectionTitle title={text.title} line={text.line} />
          <div
            className={styles.switch}
            style={pill}
            role="tablist"
            aria-label={text.switchLabel}
            onKeyDown={onKeyDown}
            onFocus={(event) => setHeld(event.target.matches(":focus-visible"))}
            onBlur={() => setHeld(false)}
          >
            {text.levels.map((item, index) => (
              <button
                key={item.key}
                id={tabId(index)}
                type="button"
                role="tab"
                className={styles.level}
                aria-selected={index === state.index}
                aria-controls={`${ids}-card`}
                tabIndex={index === state.index ? 0 : -1}
                onClick={() => pick(index)}
              >
                {item.name}
              </button>
            ))}
          </div>
        </div>

        <div
          id={`${ids}-card`}
          role="tabpanel"
          aria-labelledby={tabId(state.index)}
          className={styles.card}
        >
          <div className={styles.head}>
            {/* Keyed, so each level's label fades in. */}
            <p key={current.key} className={styles.cardTitle}>
              {fillPlaceholders(text.cardTitle, { level: current.name })}
            </p>
            <p className={styles.cardNote}>{text.note}</p>
          </div>
          <ul className={styles.rows}>
            {sample.categories.map(({ key, name }) => {
              if (!isScoreKey(key)) return null;
              const value = scores[key];
              const fill: CSSProperties & Record<"--bar", string> = { "--bar": `${value}%` };
              return (
                <li key={key} className={styles.row} data-lowest={value === lowest}>
                  <span className={styles.rowName}>
                    {name}
                    {sameAtEveryLevel(key) ? (
                      <span className={styles.same}>{text.same}</span>
                    ) : null}
                  </span>
                  <ScoreForReaders score={current.scores[key]} />
                  <span className={styles.value} aria-hidden="true">
                    {value}
                  </span>
                  <span className={styles.track} aria-hidden="true">
                    <span className={styles.fill} style={fill} />
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </MarketingSection>
  );
}
