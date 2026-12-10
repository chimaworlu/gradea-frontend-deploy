"use client";

import Image from "next/image";
import { useEffect, useReducer, useRef, type CSSProperties } from "react";
import { HOME_ATS_CHIP_STAGGER_MS, HOME_ATS_ROW_STAGGER_MS } from "../../../lib/config";
import { fillPlaceholders, getContent } from "../../../lib/content";
import {
  ATS_INITIAL,
  ATS_READ,
  ATS_TOTAL,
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
import { MarketingSection } from "../MarketingShell";
import motion from "../motion.module.css";
import styles from "./HomeAts.module.css";
import { useFitScale } from "./useFitScale";

const text = getContent("marketing/home").ats;

/** The logo files' own sizes (public/marketing/ats-logos), so each keeps its shape. */
const LOGO_SIZE: Record<string, { width: number; height: number }> = {
  workable: { width: 492, height: 81 },
};
const DEFAULT_LOGO_SIZE = { width: 216, height: 60 };

type Delay = CSSProperties & Record<"--delay", string>;
const delay = (ms: number, reduced: boolean): Delay => ({ "--delay": reduced ? "0ms" : `${ms}ms` });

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
      <div className={styles.platforms}>
        <p className={styles.platformsLabel}>{text.platformsLabel}</p>
        <ul className={styles.logos}>
          {text.platforms.map((platform) => {
            const size = LOGO_SIZE[platform.key] ?? DEFAULT_LOGO_SIZE;
            return (
              <li key={platform.key}>
                <Image
                  className={styles.logo}
                  data-platform={platform.key}
                  src={`/marketing/ats-logos/${platform.key}.svg`}
                  alt={platform.name}
                  width={size.width}
                  height={size.height}
                />
              </li>
            );
          })}
        </ul>
      </div>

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
          <Readout frame={frame} read={read} reduced={reduced} />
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

/** The right side: the status row, the score, the parsed fields and, in state 4, the chips. */
function Readout({ frame, read, reduced }: { frame: AtsFrame; read: number; reduced: boolean }) {
  const readout = text.readout;
  const fill: CSSProperties & Record<"--fill", number> = {
    "--fill": frame.result ? ATS_READ / ATS_TOTAL : 0,
  };
  // Each group's label, then its chips, come in one after another, counting on across groups.
  const starts = readout.chips.map((_, group) =>
    readout.chips.slice(0, group).reduce((count, previous) => count + previous.items.length + 1, 0),
  );
  return (
    <div className={styles.readout}>
      <div className={styles.status}>
        <span className={styles.thumb}>
          <span />
          <span />
          <span />
        </span>
        <span className={styles.statusText}>
          <span className={styles.statusTitle}>{readout.title}</span>
          <span className={styles.statusSubtitle}>{readout.subtitle[frame.subtitle]}</span>
        </span>
        <span className={styles.pill} data-pill={frame.pill}>
          {frame.pill === "scanning" ? (
            <FieldIcon name="loader" className={styles.spinner} />
          ) : null}
          {frame.pill === "issue" ? <span className={styles.dot} /> : null}
          {readout.pill[frame.pill]}
        </span>
      </div>

      <div className={styles.scoreBox} data-result={frame.result}>
        <p className={styles.score}>
          {fillPlaceholders(readout.score, { read, total: ATS_TOTAL })}
        </p>
        <div className={styles.track}>
          <div className={styles.fill} style={fill} />
        </div>
      </div>

      <p className={styles.parsedLabel}>{readout.parsedLabel}</p>
      {frame.rows === "none" ? (
        <p className={styles.waiting}>{readout.waiting}</p>
      ) : (
        <ul className={styles.rows}>
          {readout.fields.map((field, index) => {
            const rowState =
              frame.rows === "scanning" ? "scanning" : field.read ? "read" : "notRead";
            return (
              <li
                key={field.key}
                className={styles.row}
                data-row={rowState}
                style={delay(index * HOME_ATS_ROW_STAGGER_MS, reduced)}
              >
                {rowState === "scanning" ? (
                  <FieldIcon name="loader" className={styles.spinner} />
                ) : (
                  <FieldIcon
                    name={rowState === "read" ? "check" : "alert"}
                    className={styles.icon}
                  />
                )}
                <span className={styles.rowLabel}>{field.label}</span>
                <span className={styles.rowResult}>
                  {rowState === "scanning" ? readout.scanning : field.result}
                </span>
              </li>
            );
          })}
        </ul>
      )}

      {frame.result ? (
        <div className={styles.chipGroups}>
          {readout.chips.map((group, groupIndex) => (
            <div key={group.key} className={styles.chipGroup}>
              <p
                className={styles.chipLabel}
                style={delay((starts[groupIndex] ?? 0) * HOME_ATS_CHIP_STAGGER_MS, reduced)}
              >
                {group.label}
              </p>
              <ul className={styles.chips}>
                {group.items.map((item, itemIndex) => (
                  <li
                    key={item}
                    className={styles.chip}
                    data-tone={group.tone}
                    style={delay(
                      ((starts[groupIndex] ?? 0) + 1 + itemIndex) * HOME_ATS_CHIP_STAGGER_MS,
                      reduced,
                    )}
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}
