"use client";

import { useEffect, useReducer, useRef } from "react";
import { getContent } from "../../../lib/content";
import {
  ATS_INITIAL,
  atsReducer,
  atsView,
  type AtsFrame,
  type AtsState,
} from "../../../lib/marketing/ats";
import { playAts, type AtsTimeline } from "../../../lib/marketing/ats-timeline";
import { loadGsap } from "../../../lib/marketing/gsap";
import { onceHalfVisible } from "../../../lib/marketing/motion";
import { useReducedMotion } from "../../../lib/marketing/use-reduced-motion";
import { FieldIcon } from "../../icons/FieldIcon";
import { AtsReadout } from "../AtsReadout";
import { JobPlatforms } from "../JobPlatforms";
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import styles from "./HomeAts.module.css";
import { useFitScale } from "./useFitScale";

const text = getContent("marketing/home").ats;

/**
 * G1 ATS section: the title and line, the platforms we read job links from, then the dark panel
 * with a sample CV on the left and what an ATS reads from it on the right (G1 notes, "ATS
 * section"). Four states play once when about half visible and it rests on state 4; Replay
 * restarts it. Reduced motion shows state 4 with no Replay. Screen readers get one sentence; the
 * panel is a picture.
 */
export function HomeAts({ initial = ATS_INITIAL }: { initial?: AtsState }) {
  const reduced = useReducedMotion();
  const [state, dispatch] = useReducer(atsReducer, initial);
  const { frame, read, replay } = atsView(state, reduced);
  const panel = useRef<HTMLDivElement>(null);
  const paper = useRef<HTMLDivElement>(null);
  const sizer = useRef<HTMLDivElement>(null);
  const scan = useRef<HTMLDivElement>(null);
  useFitScale(paper, sizer);

  // Starts by itself when the panel is about half visible (never with reduced motion).
  const waiting = state.status === "waiting";
  useEffect(() => {
    const element = panel.current;
    if (element === null || reduced || !waiting) return;
    return onceHalfVisible(element, () => dispatch({ type: "visible" }));
  }, [reduced, waiting]);

  // One run at a time: Replay (a new run) stops the one before. GSAP loads only now.
  const playing = state.status === "playing";
  useEffect(() => {
    if (reduced || !playing) return;
    let stopped = false;
    let timeline: AtsTimeline | undefined;
    loadGsap().then(
      (gsap) => {
        if (!stopped) timeline = playAts(gsap, dispatch, scan.current);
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
  }, [reduced, playing, state.run]);

  return (
    <MarketingSection title={text.title} line={text.line} centred>
      <JobPlatforms />

      <div ref={panel} className={styles.panel} data-stage={frame.stage}>
        <p className={motion.visuallyHidden}>{text.description}</p>
        <div className={styles.body} aria-hidden="true">
          <div ref={paper} className={styles.paper}>
            <div ref={sizer} className={styles.sizer} />
            <div className={styles.pageBox}>
              <CvPage frame={frame} />
              {reduced ? null : (
                <div className={styles.scanLane}>
                  <div ref={scan} className={styles.scan} />
                </div>
              )}
            </div>
          </div>
          <AtsReadout frame={frame} read={read} reduced={reduced} />
        </div>
        {replay ? (
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.replay}
              onClick={() => dispatch({ type: "replay" })}
            >
              <FieldIcon name="rotateCcw" className={styles.icon} />
              {text.replay}
            </button>
          </div>
        ) : null}
      </div>
    </MarketingSection>
  );
}

/** The made-up sample CV (Ada Eze, an example.com email), drawn as a picture of a page. */
function CvPage({ frame }: { frame: AtsFrame }) {
  const cv = text.cv;
  return (
    <div className={styles.sheet}>
      <p className={styles.cvName}>{cv.name}</p>
      <p className={styles.cvRole}>{cv.role}</p>
      <p className={styles.cvContact}>
        {cv.contact.map((item) => (
          <span key={item}>{item}</span>
        ))}
      </p>

      <p className={styles.cvHeading}>{cv.summaryHeading}</p>
      <p className={styles.cvText}>{cv.summary}</p>

      <p className={styles.cvHeading}>{cv.experienceHeading}</p>
      {cv.roles.map((role) => (
        <div key={role.title} className={styles.cvJob}>
          <p className={styles.cvRow}>
            <span className={styles.cvStrong}>{role.title}</span>
            <span className={styles.cvDates}>{role.dates}</span>
          </p>
          <ul className={styles.cvList}>
            {role.lines.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
      ))}

      <p className={styles.cvHeading}>{cv.educationHeading}</p>
      <p className={styles.cvRow}>
        <span className={styles.cvStrong}>{cv.education.title}</span>
        <span className={styles.cvDates}>{cv.education.dates}</span>
      </p>

      <p className={styles.cvHeading}>{cv.skillsHeading}</p>
      {cv.skills.map((skill) => (
        <p key={skill.label} className={styles.cvText}>
          <span className={styles.cvStrong}>{skill.label}</span> {skill.text}
        </p>
      ))}

      <p className={styles.cvHeading}>{cv.languagesHeading}</p>
      <div className={styles.languages}>
        {/* Borderless: a bold header row and thin lines between rows, no outer box. From state 3
            it gets the amber outline and the "Table not read" tag. */}
        <div className={styles.tableBox} data-flagged={frame.tableFlagged}>
          <table className={styles.table}>
            <thead>
              <tr>
                {cv.languages.header.map((cell) => (
                  <th key={cell}>{cell}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {cv.languages.rows.map(([language, level]) => (
                <tr key={language}>
                  <td className={styles.cvStrong}>{language}</td>
                  <td>{level}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {frame.tableFlagged ? (
          <span className={styles.tableTag}>
            <span className={styles.dot} />
            {cv.tableTag}
          </span>
        ) : null}
      </div>
    </div>
  );
}
