"use client";

import {
  useEffect,
  useId,
  useRef,
  type CSSProperties,
  type Dispatch,
  type KeyboardEvent,
} from "react";
import { fillPlaceholders, getContent } from "../../../lib/content";
import {
  DEMO_KINDS,
  demoView,
  type DemoAction,
  type DemoFrame,
  type DemoKind,
  type DemoLive,
  type DemoState,
} from "../../../lib/marketing/demo";
import { playDemo, type DemoTimeline } from "../../../lib/marketing/demo-timeline";
import { loadGsap } from "../../../lib/marketing/gsap";
import { onceHalfVisible } from "../../../lib/marketing/motion";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { FieldIcon } from "../../icons/FieldIcon";
import motion from "../motion.module.css";
import { nextTab } from "./HomeHero";
import styles from "./HomeDemo.module.css";

/**
 * G1 Demo: one dark card with the General and Job-specific demos, six beats each (G1 notes,
 * "Demo"). It plays once when about half visible and stays on beat 6; a tab or Replay restarts it.
 * The picture (sample page, score, card, cursor) is hidden from screen readers, which get the
 * demo's one-line description instead; the tabs, Try it and Replay are real controls.
 */
export function HomeDemo({
  state,
  dispatch,
  onTryIt,
}: {
  state: DemoState;
  dispatch: Dispatch<DemoAction>;
  onTryIt: (kind: DemoKind) => void;
}) {
  const text = getContent("marketing/home").demo;
  const reduced = useReducedMotion();
  const { frame, live, cursor, replay } = demoView(state, reduced);
  const ids = useId();
  const tabId = (kind: DemoKind) => `${ids}-tab-${kind}`;
  const panelId = `${ids}-panel`;
  const card = useRef<HTMLDivElement>(null);
  const scan = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);

  // The sample page has one size everywhere (same lines at every width). Where its column is
  // narrower than the page, the whole page is drawn smaller, like a picture, instead of reflowing.
  useEffect(() => {
    const element = paper.current;
    const natural = sizer.current;
    if (element === null || natural === null) return;
    const fit = () => {
      const style = getComputedStyle(element);
      const room =
        element.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      const scale = natural.offsetWidth > 0 ? Math.min(1, room / natural.offsetWidth) : 1;
      element.style.setProperty("--cv-scale", String(scale));
    };
    const observer = new ResizeObserver(fit);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Starts by itself when the card is about half visible (never with reduced motion).
  const waiting = state.status === "waiting";
  useEffect(() => {
    const element = card.current;
    if (element === null || reduced || !waiting) return;
    return onceHalfVisible(element, () => dispatch({ type: "visible" }));
  }, [reduced, waiting, state.run, dispatch]);

  // One run at a time: a restart (a new run) stops the one before.
  const playing = state.status === "playing";
  useEffect(() => {
    if (reduced || !playing) return;
    let stopped = false;
    let timeline: DemoTimeline | undefined;
    loadGsap().then(
      (gsap) => {
        if (!stopped) timeline = playDemo(gsap, state.kind, dispatch, scan.current);
      },
      // Without GSAP there is nothing to play: show the end, as with reduced motion.
      () => {
        if (!stopped) dispatch({ type: "finish" });
      },
    );
    return () => {
      stopped = true;
      timeline?.kill();
    };
  }, [reduced, playing, state.run, state.kind, dispatch]);

  function onTabKey(event: KeyboardEvent<HTMLDivElement>) {
    const next = nextTab(DEMO_KINDS, state.kind, event.key);
    if (next === undefined) return;
    event.preventDefault();
    dispatch({ type: "tab", kind: next });
    document.getElementById(tabId(next))?.focus();
  }

  const demo = text[state.kind];

  return (
    <section className={styles.section} aria-labelledby={`${ids}-title`}>
      <div
        ref={card}
        className={styles.card}
        data-demo-kind={state.kind}
        data-demo-beat={frame.beat}
      >
        <div className={styles.header}>
          <h2 id={`${ids}-title`} className={styles.title}>
            {text.title}
          </h2>
          <div
            className={styles.tabs}
            role="tablist"
            aria-label={text.tabsLabel}
            onKeyDown={onTabKey}
          >
            {DEMO_KINDS.map((kind) => (
              <button
                key={kind}
                id={tabId(kind)}
                type="button"
                role="tab"
                className={styles.tab}
                aria-selected={state.kind === kind}
                aria-controls={panelId}
                tabIndex={state.kind === kind ? 0 : -1}
                onClick={() => dispatch({ type: "tab", kind })}
              >
                {text.tabs[kind]}
              </button>
            ))}
          </div>
        </div>

        <div
          id={panelId}
          role="tabpanel"
          aria-labelledby={tabId(state.kind)}
          className={styles.body}
        >
          <p className={motion.visuallyHidden}>{demo.description}</p>

          <div ref={paper} className={styles.paper} aria-hidden="true">
            <div ref={sizer} className={styles.sizer} />
            {/* The job and the CV share one spot, so the card keeps its height when the CV takes
                over from the job. The page showing is keyed by run, so each start slides in. */}
            <div className={styles.pages}>
              <div
                key={`cv-${state.run}-${frame.page === "cv"}`}
                className={styles.page}
                data-shown={frame.page === "cv"}
              >
                <CvPage frame={frame} />
              </div>
              <div
                key={`job-${state.run}-${frame.page === "job"}`}
                className={styles.page}
                data-shown={frame.page === "job"}
              >
                <JobPage />
              </div>
              {/* The scan line stays inside the page; the lane is not keyed, so for Job-specific
                  the same line crosses the job, then the CV. */}
              {frame.scanning && !reduced && (
                <div className={styles.scanLane}>
                  <div ref={scan} className={styles.scan} />
                </div>
              )}
            </div>
          </div>

          <div className={styles.results} aria-hidden="true">
            <ScoreRow frame={frame} live={live} label={demo.scoreLabel} />
            {state.kind === "general" ? (
              <Bars frame={frame} live={live} />
            ) : (
              <Chips frame={frame} />
            )}
            <StatusCard kind={state.kind} frame={frame} live={live} cursor={cursor} />
          </div>

          {frame.cta && (
            <div className={styles.actions}>
              <button type="button" className={styles.tryIt} onClick={() => onTryIt(state.kind)}>
                {text.tryIt}
              </button>
              {replay && (
                <button
                  type="button"
                  className={styles.replay}
                  onClick={() => dispatch({ type: "replay" })}
                >
                  <FieldIcon name="rotateCcw" className={styles.icon} />
                  {text.replay}
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/** The ring sweeps with the counted score (the arc is the score out of 100). */
function ScoreRow({ frame, live, label }: { frame: DemoFrame; live: DemoLive; label: string }) {
  return (
    <div className={styles.scoreRow}>
      <div className={styles.ring} data-tone={frame.tone}>
        <svg viewBox="0 0 100 100" className={styles.ringSvg}>
          <circle className={styles.ringTrack} cx="50" cy="50" r="44" pathLength={100} />
          <circle
            className={styles.ringArc}
            cx="50"
            cy="50"
            r="44"
            pathLength={100}
            strokeDasharray="100"
            strokeDashoffset={100 - live.score}
          />
        </svg>
        <span className={styles.ringNumber}>{live.score}</span>
      </div>
      <div className={styles.scoreText}>
        <p className={styles.scoreLabel}>{label}</p>
        <p key={frame.status} className={styles.status}>
          {frame.status}
        </p>
        <p className={styles.detail}>{frame.detail}</p>
      </div>
    </div>
  );
}

/** General: the four categories; the flagged one amber with an amber number. */
function Bars({ frame, live }: { frame: DemoFrame; live: DemoLive }) {
  return (
    <ul className={styles.bars}>
      {frame.bars.map((bar, index) => {
        const value = live.bars[index] ?? bar.value;
        const fill: CSSProperties & Record<"--bar", string> = { "--bar": `${value}%` };
        return (
          <li key={bar.name} className={styles.bar} data-flagged={bar.flagged}>
            <span className={styles.barName}>{bar.name}</span>
            <span className={styles.barValue}>{frame.barsScored ? value : "-"}</span>
            <span className={styles.barTrack}>
              <span className={styles.barFill} style={fill} />
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** Job-specific: the requirements found, then matched (green, with a check) or missing (amber). */
function Chips({ frame }: { frame: DemoFrame }) {
  const text = getContent("marketing/home").demo;
  return (
    <div className={styles.chipsBlock}>
      <p className={styles.chipsTitle}>{frame.chipsTitle}</p>
      <ul className={styles.chips}>
        {frame.chips.map((chip, index) => {
          const order: CSSProperties & Record<"--order", number> = { "--order": index };
          return (
            <li key={chip.name} className={styles.chip} data-state={chip.state} style={order}>
              {chip.state === "matched" && <FieldIcon name="check" className={styles.chipIcon} />}
              {chip.name}
              {chip.state !== "found" && (
                <span className={motion.visuallyHidden}>
                  {" "}
                  {chip.state === "matched" ? text.matched : text.missing}
                </span>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The card under the score: the steps, the flagged line, Fix this line, the draft, then done. */
function StatusCard({
  kind,
  frame,
  live,
  cursor,
}: {
  kind: DemoKind;
  frame: DemoFrame;
  live: DemoLive;
  cursor: boolean;
}) {
  const text = getContent("marketing/home").demo;
  const demo = text[kind];
  const selected = text.cv.lines[demo.selectedLine] ?? "";

  if (frame.card === "steps") {
    return (
      <div className={styles.statusCard}>
        <p className={styles.cardLabel}>{text.stepsLabel}</p>
        <ol className={styles.steps}>
          {demo.steps.map((step, index) => {
            const number = index + 1;
            const state =
              number <= frame.stepsDone
                ? "done"
                : number === frame.stepRunning
                  ? "running"
                  : "next";
            return (
              <li key={step} className={styles.step} data-state={state}>
                {step}
                {state === "done" && <FieldIcon name="check" className={styles.stepIcon} />}
              </li>
            );
          })}
        </ol>
      </div>
    );
  }

  if (frame.card === "draft") {
    const characters = Array.from(demo.rewrite);
    const typing = live.typed < characters.length;
    return (
      <div key="draft" className={styles.statusCard}>
        <p className={styles.cardLabel}>{text.draft}</p>
        <p className={styles.cardLine}>
          {characters.slice(0, live.typed).join("")}
          {typing && <span className={motion.caret} />}
        </p>
        <span className={styles.fakeButtonWrap}>
          <span className={styles.fakeButton} data-pressed={live.pressed === "keep"}>
            {text.keep}
          </span>
          {cursor && frame.cursor === "keep" && <Cursor className={styles.cursorToKeep} />}
        </span>
      </div>
    );
  }

  if (frame.card === "approved") {
    return (
      <div key="approved" className={styles.statusCard}>
        <p className={`${styles.cardLabel} ${styles.cardLabelApproved}`}>
          <FieldIcon name="check" className={styles.icon} />
          {demo.approved.label}
        </p>
        <p className={styles.cardLine}>{demo.rewrite}</p>
        <p className={styles.cardNote}>
          {fillPlaceholders(demo.approved.result, {
            from: demo.before.score,
            to: demo.after.score,
          })}
        </p>
      </div>
    );
  }

  // flag (beat 3) and fix (beat 4: the same card with Fix this line).
  return (
    <div key="flag" className={styles.statusCard}>
      <p className={`${styles.cardLabel} ${styles.cardLabelFlagged}`}>{demo.flag.label}</p>
      <p className={styles.cardLine}>{selected}</p>
      <p className={styles.cardNote}>{demo.flag.reason}</p>
      {frame.card === "fix" && (
        <span className={styles.fakeButtonWrap}>
          <span className={styles.fakeButton} data-pressed={live.pressed === "fix"}>
            {text.fix}
          </span>
          {cursor && <Cursor className={styles.cursorToFix} />}
        </span>
      )}
    </div>
  );
}

/** The picture's pointer (not a real cursor), Lucide mouse-pointer-2. */
function Cursor({ className }: { className: string | undefined }) {
  return (
    <svg className={`${styles.cursor} ${className ?? ""}`} viewBox="0 0 24 24">
      <path d="M4.037 4.688a.495.495 0 0 1 .651-.651l16 6.5a.5.5 0 0 1-.063.947l-6.124 1.58a2 2 0 0 0-1.438 1.435l-1.579 6.126a.5.5 0 0 1-.947.063z" />
    </svg>
  );
}

/** The sample CV (made up, example.com email). */
function CvPage({ frame }: { frame: DemoFrame }) {
  const cv = getContent("marketing/home").demo.cv;
  return (
    <div className={styles.sheet}>
      <p className={styles.sheetName}>{cv.name}</p>
      <p className={styles.sheetMeta}>{cv.contact}</p>
      <p className={styles.sheetHeading}>{cv.summaryHeading}</p>
      <p className={styles.sheetText}>{cv.summary}</p>
      <p className={styles.sheetHeading}>{cv.experienceHeading}</p>
      <p className={styles.sheetRole}>{cv.role}</p>
      <ul className={styles.sheetLines}>
        {frame.lines.map((line, index) => {
          const order: CSSProperties & Record<"--order", number> = { "--order": index };
          return (
            <li key={index} className={styles.cvLine} data-state={line.state} style={order}>
              <span key={line.state === "approved" ? "new" : "old"} className={styles.cvLineText}>
                {line.text}
              </span>
              {line.state === "approved" && (
                <FieldIcon name="check" className={styles.cvLineIcon} />
              )}
            </li>
          );
        })}
      </ul>
      <p className={styles.sheetHeading}>{cv.educationHeading}</p>
      <p className={styles.sheetText}>{cv.education}</p>
    </div>
  );
}

/** The sample job description, its key requirements picked out in navy. */
function JobPage() {
  const job = getContent("marketing/home").demo.job;
  return (
    <div className={styles.sheet}>
      <p className={styles.sheetName}>{job.title}</p>
      <p className={styles.sheetMeta}>{job.meta}</p>
      {job.sections.map((section) => (
        <div key={section.heading}>
          <p className={styles.sheetHeading}>{section.heading}</p>
          <ul className={section.list ? styles.jobList : styles.jobPlain}>
            {section.items.map((item) => (
              <li key={item.before + item.keyword} className={styles.sheetText}>
                {item.before}
                {item.keyword !== "" && <strong className={styles.keyword}>{item.keyword}</strong>}
                {item.after}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
