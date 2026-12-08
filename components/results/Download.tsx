"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type RefObject,
} from "react";
import { getContent } from "../../lib/content";
import {
  downloadCv,
  failureView,
  reportDownloadFailure,
  saveFile,
  type CvFile,
} from "../../lib/scan/download";
import { FieldIcon } from "../icons/FieldIcon";
import uploadStyles from "../scan/upload.module.css";
import styles from "./download.module.css";
import { keepFocusInside } from "./popup-focus";

/** Where a download is: B8 Generating, Done (with the saved file) or Failed. */
export type DownloadStep =
  | { kind: "generating" }
  | { kind: "done"; file: CvFile; url: string }
  | { kind: "failed"; body: string; canRetry: boolean };

const TITLE_ID = "download-title";

/**
 * The inside of the B8 popup for one step, with no state of its own. Generating has no buttons
 * and no close (B8 dev notes): the page is dimmed so a second download cannot start.
 */
export function DownloadPopupBody({
  step,
  onAgain,
  onRetry,
  onClose,
}: {
  step: DownloadStep;
  onAgain: () => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const text = getContent("app/download");
  if (step.kind === "generating") {
    return (
      <div className={styles.content}>
        <FieldIcon name="loader" className={`${styles.icon} ${styles.spinner}`} />
        <h2 id={TITLE_ID} className={styles.title}>
          {text.generating.title}
        </h2>
        <p className={styles.line} role="status">
          {text.generating.body}
        </p>
      </div>
    );
  }
  if (step.kind === "done") {
    return (
      <>
        <div className={styles.content}>
          <FieldIcon name="circleCheck" className={`${styles.icon} ${styles.done}`} />
          <h2 id={TITLE_ID} className={styles.title}>
            {text.done.title}
          </h2>
          <div className={styles.lines}>
            <p className={styles.line}>{text.done.downloading}</p>
            <p className={styles.line}>{text.done.expectation}</p>
            {/* Only with at least one approved change in the file (x-approved-changes). */}
            {step.file.approvedChanges > 0 ? (
              <p className={styles.line}>{text.done.approvedChanges}</p>
            ) : null}
            {/* Only when the PDF left symbols out (x-skipped-symbols). */}
            {step.file.skippedSymbols ? (
              <p className={styles.line}>{text.done.skippedSymbols}</p>
            ) : null}
          </div>
        </div>
        <div className={styles.actions}>
          <button
            type="button"
            className={`${uploadStyles.primary} ${styles.primary}`}
            onClick={onAgain}
            data-autofocus
          >
            {text.done.downloadAgain}
          </button>
          <button
            type="button"
            className={`${uploadStyles.textButton} ${styles.close}`}
            onClick={onClose}
          >
            {text.done.close}
          </button>
        </div>
      </>
    );
  }
  return (
    <>
      <div className={styles.content}>
        <FieldIcon name="alert" className={`${styles.icon} ${styles.failed}`} />
        <h2 id={TITLE_ID} className={styles.title}>
          {text.failed.title}
        </h2>
        <p className={styles.line} role="alert">
          {step.body}
        </p>
      </div>
      <div className={styles.actions}>
        {step.canRetry ? (
          <button
            type="button"
            className={`${uploadStyles.primary} ${styles.primary}`}
            onClick={onRetry}
            data-autofocus
          >
            {text.failed.tryAgain}
          </button>
        ) : null}
        <button
          type="button"
          className={`${uploadStyles.textButton} ${styles.close}`}
          onClick={onClose}
          data-autofocus={step.canRetry ? undefined : true}
        >
          {text.failed.close}
        </button>
      </div>
    </>
  );
}

/**
 * The B8 popup: centred over a dimmed page like the other popups. Focus moves to the step's
 * main button (Generating: the popup itself), Tab stays inside, and Esc or a press outside
 * closes Done and Failed. Generating cannot be closed.
 */
export function DownloadPopup({
  step,
  onAgain,
  onRetry,
  onClose,
}: {
  step: DownloadStep;
  onAgain: () => void;
  onRetry: () => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const closable = step.kind !== "generating";

  useEffect(() => {
    const target = dialog.current?.querySelector<HTMLElement>("[data-autofocus]") ?? dialog.current;
    target?.focus();
  }, [step.kind]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (closable) onClose();
      return;
    }
    if (event.key === "Tab" && !closable) {
      // Nothing to move to while the file is made.
      event.preventDefault();
      return;
    }
    keepFocusInside(event, dialog.current);
  }

  function onScrimPress(event: MouseEvent<HTMLDivElement>) {
    if (event.target !== event.currentTarget) return;
    // Keeps the browser from moving focus to the page, so closing can give it back.
    event.preventDefault();
    if (closable) onClose();
  }

  return (
    <div className={uploadStyles.scrim} onKeyDown={onKeyDown} onMouseDown={onScrimPress}>
      <div
        ref={dialog}
        className={`${uploadStyles.popup} ${styles.popup}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={TITLE_ID}
        aria-busy={closable ? undefined : true}
        tabIndex={-1}
        data-download={step.kind}
      >
        <DownloadPopupBody step={step} onAgain={onAgain} onRetry={onRetry} onClose={onClose} />
      </div>
    </div>
  );
}

/**
 * Runs a CV download for one scan (B8, PRD Section 14): Generating while the request runs,
 * then Done once the file is handed to the browser to save, or Failed. "Download again" saves
 * the same file again with no new request (AGENTS.md section 5). Closing gives focus back to
 * the button that opened the menu.
 */
export function useCvDownload(scanSessionId: string, opener: RefObject<HTMLElement | null>) {
  const [step, setStep] = useState<DownloadStep | undefined>(undefined);
  const running = useRef(false);
  const fileUrl = useRef<string | undefined>(undefined);

  function release() {
    if (fileUrl.current !== undefined) URL.revokeObjectURL(fileUrl.current);
    fileUrl.current = undefined;
  }

  // The saved file's address is let go when the page goes.
  useEffect(() => release, []);

  async function start() {
    if (running.current) return;
    running.current = true;
    release();
    setStep({ kind: "generating" });
    const result = await downloadCv(scanSessionId);
    running.current = false;
    if (result.kind === "ok") {
      const url = URL.createObjectURL(result.file.blob);
      fileUrl.current = url;
      saveFile(url, result.file.fileName);
      setStep({ kind: "done", file: result.file, url });
      return;
    }
    reportDownloadFailure(result);
    setStep({ kind: "failed", ...failureView(result) });
  }

  function close() {
    release();
    setStep(undefined);
    opener.current?.focus();
  }

  const popup =
    step === undefined ? null : (
      <DownloadPopup
        step={step}
        onAgain={() => {
          if (step.kind === "done") saveFile(step.url, step.file.fileName);
        }}
        onRetry={() => void start()}
        onClose={close}
      />
    );

  return { start: () => void start(), popup };
}
