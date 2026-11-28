"use client";

import { useEffect, useRef, useState } from "react";
import { JOB_LINK_READ_TIMEOUT_SECONDS } from "../../lib/config";
import { errorMessage, getContent } from "../../lib/content";
import {
  initialJobDescription,
  jobDescriptionStep,
  jobLinkOutcome,
  jobTextForScan,
  linkLineExplains,
  linkToRead,
  readJobLink,
  type JobDescriptionAction,
  type JobDescriptionState,
  type JobWay,
} from "../../lib/scan/job-link";
import type { JobDescriptionCode } from "../../lib/scan/upload";
import { FieldIcon } from "../icons/FieldIcon";
import styles from "./upload.module.css";

/** The paste box, focused by id after a switch to its tab (one job block per page). */
const PASTE_BOX_ID = "job-description";

export type JobDescription = {
  state: JobDescriptionState;
  /** What the scan sends (lib/scan/job-link.ts jobTextForScan). */
  text: string;
  /** The link line already says why there is no text (lib/scan/job-link.ts). */
  linkExplains: boolean;
  problem: JobDescriptionCode | undefined;
  /** A problem with the text: shown under the paste box, which gets the focus. */
  showProblem: (code: JobDescriptionCode) => void;
  dispatch: (action: JobDescriptionAction) => void;
  read: (link: string) => void;
  /** "Review text" and "Paste text": the paste tab, with the focus in the box. */
  showPaste: () => void;
};

/**
 * The job description block's state, shared by A1 and the B6 popup. A guest passes the bot token
 * the scan upload uses and is told when a read used it, so the scan gets a fresh one (a token
 * works once). A signed-in user passes none.
 */
export function useJobDescription({
  botToken,
  onBotTokenUsed,
}: { botToken?: string; onBotTokenUsed?: () => void } = {}): JobDescription {
  const [state, setState] = useState<JobDescriptionState>(initialJobDescription);
  const [problem, setProblem] = useState<JobDescriptionCode | undefined>(undefined);
  const [focusRequest, setFocusRequest] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latestRead = useRef(0);

  // After a switch to the paste tab the box exists only on the next render, so focus waits.
  useEffect(() => {
    if (focusRequest > 0) document.getElementById(PASTE_BOX_ID)?.focus();
  }, [focusRequest]);

  useEffect(() => () => clearTimeout(timer.current), []);

  function dispatch(action: JobDescriptionAction) {
    // Switching tab or changing the link ends a read, so its timer goes too.
    if (action.type !== "pasteText") clearTimeout(timer.current);
    setState((current) => jobDescriptionStep(current, action));
    if (action.type === "pasteText") setProblem(undefined);
  }

  function showPaste() {
    dispatch({ type: "choose", way: "paste" });
    setFocusRequest((count) => count + 1);
  }

  /** Reads `link` (the box's new value on a paste, its value on Enter). */
  function read(link: string) {
    clearTimeout(timer.current);
    const next = jobDescriptionStep(jobDescriptionStep(state, { type: "link", value: link }), {
      type: "read",
    });
    setState(next);
    const checked = linkToRead(link);
    if (next.status.kind !== "reading" || checked.kind !== "ok") return;
    const { readId } = next;
    latestRead.current = readId;
    timer.current = setTimeout(() => {
      setState((current) => jobDescriptionStep(current, { type: "timeout", readId }));
    }, JOB_LINK_READ_TIMEOUT_SECONDS * 1000);
    const token = botToken;
    void readJobLink(checked.link, token).then((result) => {
      if (token !== undefined) onBotTokenUsed?.();
      const outcome = jobLinkOutcome(result);
      // The step drops an answer for a read that was cancelled, replaced or timed out.
      setState((current) => jobDescriptionStep(current, { type: "answer", readId, outcome }));
      if (latestRead.current === readId) {
        clearTimeout(timer.current);
        if (outcome.kind === "found") setProblem(undefined);
      }
    });
  }

  return {
    state,
    text: jobTextForScan(state),
    linkExplains: linkLineExplains(state),
    problem,
    showProblem: (code) => {
      setProblem(code);
      showPaste();
    },
    dispatch,
    read,
    showPaste,
  };
}

/**
 * The Job-specific block (A1 "Job-specific paste", "text too short" and the four "Job-specific
 * link" states; B6 uses the same one). The text and the link are kept in the page's memory only
 * (PRD FR-54): autoComplete off stops the browser keeping them for a restored tab, and spellCheck
 * off stops a browser's online spell checker sending them away.
 */
export function JobDescriptionField({
  job,
  readOnly,
}: {
  job: JobDescription;
  /** While the upload runs nothing here can be changed. */
  readOnly?: boolean;
}) {
  const text = getContent("app/upload").jobDescription;
  const { state, problem } = job;
  const pasted = useRef(false);
  const onLink = state.way === "link";
  const failed = state.status.kind === "failed";
  const describedBy =
    problem === undefined
      ? "job-description-helper"
      : "job-description-problem job-description-helper";

  function wayButton(way: JobWay, label: string) {
    const selected = state.way === way;
    return (
      <button
        type="button"
        className={`${styles.switchOption} ${styles.jobWay} ${selected ? styles.switchSelected : ""}`}
        aria-pressed={selected}
        disabled={readOnly}
        onClick={() => job.dispatch({ type: "choose", way })}
      >
        <span>{label}</span>
      </button>
    );
  }

  return (
    <div className={styles.job}>
      <label className={styles.jobLabel} htmlFor={onLink ? "job-link" : PASTE_BOX_ID}>
        {text.label}
      </label>
      <div className={styles.jobWays} role="group" aria-label={text.waysLabel}>
        {wayButton("paste", text.pasteText)}
        {wayButton("link", text.fromLink)}
      </div>

      {onLink ? (
        <>
          <input
            id="job-link"
            type="url"
            inputMode="url"
            className={`${styles.jobLink} ${failed ? styles.jobTextInvalid : ""}`}
            placeholder={text.link.placeholder}
            aria-label={text.link.label}
            value={state.link}
            readOnly={readOnly}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={failed ? true : undefined}
            aria-describedby="job-link-status job-description-helper"
            onPaste={() => {
              pasted.current = true;
            }}
            onChange={(event) => {
              // A pasted link starts reading by itself (A1 dev notes); typing waits for Enter.
              if (pasted.current) {
                pasted.current = false;
                job.read(event.target.value);
                return;
              }
              job.dispatch({ type: "link", value: event.target.value });
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              if (!readOnly) job.read(state.link);
            }}
          />
          <LinkStatusLine job={job} />
        </>
      ) : (
        <>
          <textarea
            id={PASTE_BOX_ID}
            className={`${styles.jobText} ${problem === undefined ? "" : styles.jobTextInvalid}`}
            placeholder={text.placeholder}
            value={state.pasteText}
            onChange={(event) => job.dispatch({ type: "pasteText", value: event.target.value })}
            readOnly={readOnly}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={problem === undefined ? undefined : true}
            aria-describedby={describedBy}
          />
          <p
            id="job-description-problem"
            className={styles.jobProblem}
            role="alert"
            hidden={problem === undefined}
          >
            <FieldIcon name="alert" />
            {problem === undefined ? "" : errorMessage(problem)}
          </p>
        </>
      )}
      <p id="job-description-helper" className={styles.jobHelper}>
        {text.helper}
      </p>
    </div>
  );
}

/** Under the link box: the sites it works with, or reading, found or failed (A1 frames). */
function LinkStatusLine({ job }: { job: JobDescription }) {
  const text = getContent("app/upload").jobDescription.link;
  const { status } = job.state;
  return (
    <div id="job-link-status" aria-live="polite">
      {status.kind === "empty" ? <p className={styles.jobHelper}>{text.helper}</p> : null}
      {status.kind === "reading" ? (
        <p className={styles.linkStatus}>
          <FieldIcon name="loader" className={styles.spinner} />
          <span>{text.reading}</span>
        </p>
      ) : null}
      {status.kind === "found" ? (
        <>
          <p className={styles.linkStatus}>
            <FieldIcon name="check" className={styles.linkFound} />
            <span>
              {text.found}
              <button type="button" className={styles.linkAction} onClick={job.showPaste}>
                {text.reviewText}
              </button>
            </span>
          </p>
          {status.cut ? <p className={styles.jobHelper}>{text.cut}</p> : null}
        </>
      ) : null}
      {status.kind === "failed" ? (
        <p className={`${styles.linkStatus} ${styles.linkFailed}`} role="alert">
          <FieldIcon name="alert" />
          <span>
            {status.message}
            {status.offerPaste ? (
              <button type="button" className={styles.linkAction} onClick={job.showPaste}>
                {text.pasteText}
              </button>
            ) : null}
          </span>
        </p>
      ) : null}
    </div>
  );
}
