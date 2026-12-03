"use client";

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  MAGIC_WRITE_FACT_MAX_LENGTH,
  type MagicWriteChange,
  type PlacementTarget,
} from "../../lib/api/shared";
import { fillPlaceholders, getContent } from "../../lib/content";
import { problemText, type AutoFixPlan } from "../../lib/scan/autofix";
import {
  approveMagicWrite,
  canWrite,
  emptyAnswers,
  firstPlacement,
  keywordPlace,
  magicWriteBody,
  magicWriteOutcome,
  placeInSentence,
  requestMagicWrite,
  type MagicWriteAnswers,
  type MagicWriteStart,
} from "../../lib/scan/magic-write";
import { FieldIcon } from "../icons/FieldIcon";
import scanStyles from "../scan/scan.module.css";
import uploadStyles from "../scan/upload.module.css";
import styles from "./autofix.module.css";
import mwStyles from "./magic-write.module.css";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import { FOCUSABLE, keepFocusInside } from "./popup-focus";
import { PlacementPicker } from "./PlacementPicker";
import resultStyles from "./results.module.css";

// Magic Write on B3 and C1 (Build Plan Phase 4, PRD Section 13): the C8 popup (PRO), the C9
// locked popup (Free, no request at all), the C2 missing keyword popup and the entry points.
// What is typed into C8 stays in the popup's memory and goes out in the Magic Write request
// alone (PRD Section 19).

/** A popup frame shared by the Magic Write and C2 keyword popups: focus inside, Escape closes. */
export function Popup({
  labelledBy,
  onClose,
  closeDisabled = false,
  focusKey,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  closeDisabled?: boolean;
  /** Focus moves to the step's main control each time this changes. */
  focusKey: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const target =
      dialog.current?.querySelector<HTMLElement>("[data-autofocus]:not([disabled])") ??
      dialog.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
  }, [focusKey]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      if (!closeDisabled) onClose();
      return;
    }
    keepFocusInside(event, dialog.current);
  }

  return (
    <div className={uploadStyles.scrim} onKeyDown={onKeyDown}>
      <div
        ref={dialog}
        className={`${uploadStyles.popup} ${styles.popup}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
      >
        <button
          type="button"
          className={uploadStyles.popupClose}
          onClick={onClose}
          disabled={closeDisabled}
          aria-label={getContent("app/magic-write").close}
        >
          <FieldIcon name="close" />
        </button>
        {children}
      </div>
    </div>
  );
}

export function ActionError({ message }: { message: string | undefined }) {
  return (
    <p
      className={`${uploadStyles.failed} ${styles.error}`}
      role="alert"
      hidden={message === undefined}
    >
      <FieldIcon name="alert" />
      {message ?? ""}
    </p>
  );
}

/** The C8 steps. */
export type MagicWriteStep =
  | { kind: "form" }
  | {
      kind: "draft";
      change: MagicWriteChange;
      placements: PlacementTarget[];
      suggestedEntryId: string | null;
    }
  | { kind: "failed" };

const ANSWER_FIELDS = ["what", "when", "scale", "outcome"] as const;

/**
 * C8 Magic Write (PRO): the form, the bullet with where it goes, and Failed. The same popup for
 * every entry point; only `start` differs. A late answer after the popup is closed is dropped.
 */
export function MagicWritePopup({
  scanSessionId,
  start,
  onApproved,
  onClose,
  initialStep,
  initialAnswers,
  onPaused,
  onSettled,
}: {
  scanSessionId: string;
  start: MagicWriteStart;
  onApproved: (change: MagicWriteChange) => void;
  onClose: () => void;
  /** Opens on a given step; for rendering each state on its own in tests. */
  initialStep?: MagicWriteStep;
  initialAnswers?: MagicWriteAnswers;
  /** A request refused for the PRO fair-use pause (D2). */
  onPaused?: (until: string) => void;
  /** Each request has its answer: the page reads the usage again. */
  onSettled?: () => void;
}) {
  const text = getContent("app/magic-write");
  // From a missing keyword with a role or project picked (C2): the short form, and that entry
  // is the one "Where does this go?" starts on.
  const place = keywordPlace(start);
  const pickedEntry = place?.entry_id ?? null;
  const [step, setStep] = useState<MagicWriteStep>(initialStep ?? { kind: "form" });
  const [answers, setAnswers] = useState<MagicWriteAnswers>(initialAnswers ?? emptyAnswers);
  const [entryId, setEntryId] = useState(
    initialStep?.kind === "draft"
      ? firstPlacement(initialStep.placements, initialStep.suggestedEntryId, pickedEntry)
      : "",
  );
  const [busy, setBusy] = useState<"write" | "add" | "another" | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    return () => {
      open.current = false;
    };
  }, []);

  async function write(kind: "write" | "another") {
    if (busy !== undefined || !canWrite(answers)) return;
    setBusy(kind);
    setError(undefined);
    const outcome = magicWriteOutcome(
      await requestMagicWrite(scanSessionId, magicWriteBody(start, answers)),
    );
    // Every answer, refused or not, can change the fair-use count: the page reads it again.
    onSettled?.();
    if (!open.current) return;
    setBusy(undefined);
    if (outcome.kind === "draft") {
      setEntryId(firstPlacement(outcome.placements, outcome.suggestedEntryId, pickedEntry));
      setStep(outcome);
      return;
    }
    if (outcome.kind === "failed") {
      setStep({ kind: "failed" });
      return;
    }
    if (outcome.kind === "paused") {
      // The pause began while the popup was open: it closes, and the page shows the banner.
      onPaused?.(outcome.until);
      onClose();
      return;
    }
    setError(outcome.message);
  }

  async function add() {
    if (step.kind !== "draft" || busy !== undefined || entryId === "") return;
    setBusy("add");
    setError(undefined);
    const result = await approveMagicWrite(scanSessionId, step.change.change_id, entryId);
    if (!open.current) return;
    setBusy(undefined);
    if (result.kind !== "ok") {
      setError(problemText(result));
      return;
    }
    onApproved(result.data.change);
    onClose();
  }

  function copy(bullet: string) {
    // When the browser will not copy, the bullet is selected so it can be copied by hand.
    void navigator.clipboard.writeText(bullet).then(undefined, () => {
      const node = document.getElementById("magic-write-bullet");
      const selection = window.getSelection();
      if (node === null || selection === null) return;
      const range = document.createRange();
      range.selectNodeContents(node);
      selection.removeAllRanges();
      selection.addRange(range);
    });
  }

  const close = () => {
    if (busy === undefined) onClose();
  };

  return (
    <Popup
      labelledBy="magic-write-title"
      onClose={close}
      closeDisabled={busy !== undefined}
      focusKey={step.kind}
    >
      {step.kind === "form" && place !== undefined && start.entryPoint === "missing_keyword" ? (
        <>
          <h2 id="magic-write-title" className={styles.title}>
            {start.keyword}
          </h2>
          <p className={mwStyles.keywordKind}>
            {fillPlaceholders(text.keywordForm.addingTo, { place: placeInSentence(place.label) })}
          </p>
          <label className={mwStyles.fieldLabel} htmlFor="magic-write-what">
            {fillPlaceholders(
              place.kind === "project" ? text.keywordForm.what.project : text.keywordForm.what.role,
              { keyword: start.keyword },
            )}
          </label>
          <textarea
            id="magic-write-what"
            className={`${mwStyles.input} ${mwStyles.textarea}`}
            value={answers.what}
            placeholder={text.keywordForm.whatPlaceholder}
            onChange={(event) => {
              const value = event.target.value;
              setAnswers((current) => ({ ...current, what: value }));
              setError(undefined);
            }}
            maxLength={MAGIC_WRITE_FACT_MAX_LENGTH}
            readOnly={busy !== undefined}
            autoComplete="off"
            required
            data-autofocus
          />
          <label className={mwStyles.fieldLabel} htmlFor="magic-write-outcome">
            {text.keywordForm.outcome}
          </label>
          <input
            id="magic-write-outcome"
            className={mwStyles.input}
            type="text"
            value={answers.outcome}
            placeholder={text.keywordForm.outcomePlaceholder}
            onChange={(event) => {
              const value = event.target.value;
              setAnswers((current) => ({ ...current, outcome: value }));
              setError(undefined);
            }}
            maxLength={MAGIC_WRITE_FACT_MAX_LENGTH}
            readOnly={busy !== undefined}
            autoComplete="off"
          />
          <p className={mwStyles.onlyIfTrue}>{text.keywordForm.onlyIfTrue}</p>
          <ActionError message={error} />
          <div className={`${styles.buttons} ${mwStyles.endButtons}`}>
            <button type="button" className={uploadStyles.textButton} onClick={close}>
              {text.keywordForm.cancel}
            </button>
            <button
              type="button"
              className={uploadStyles.primary}
              onClick={() => void write("write")}
              disabled={!canWrite(answers) || busy !== undefined}
              aria-busy={busy === "write" ? true : undefined}
            >
              {busy === "write" ? (
                <FieldIcon name="loader" className={uploadStyles.spinner} />
              ) : null}
              {text.keywordForm.write}
            </button>
          </div>
        </>
      ) : null}

      {step.kind === "form" && place === undefined ? (
        <>
          <h2 id="magic-write-title" className={styles.title}>
            {text.form.title}
          </h2>
          <p className={styles.intro}>{text.form.intro}</p>
          {ANSWER_FIELDS.map((field, index) => (
            <div key={field}>
              <label className={mwStyles.fieldLabel} htmlFor={`magic-write-${field}`}>
                {text.form[field]}
              </label>
              <input
                id={`magic-write-${field}`}
                className={mwStyles.input}
                type="text"
                value={answers[field]}
                onChange={(event) => {
                  const value = event.target.value;
                  setAnswers((current) => ({ ...current, [field]: value }));
                  setError(undefined);
                }}
                maxLength={MAGIC_WRITE_FACT_MAX_LENGTH}
                readOnly={busy !== undefined}
                autoComplete="off"
                required={field === "what"}
                aria-describedby={
                  index === ANSWER_FIELDS.length - 1 ? "magic-write-helper" : undefined
                }
                data-autofocus={index === 0 ? true : undefined}
              />
            </div>
          ))}
          <p id="magic-write-helper" className={styles.helper}>
            {text.form.helper}
          </p>
          <div className={styles.buttons}>
            <button
              type="button"
              className={uploadStyles.primary}
              onClick={() => void write("write")}
              disabled={!canWrite(answers) || busy !== undefined}
              aria-busy={busy === "write" ? true : undefined}
            >
              {busy === "write" ? (
                <FieldIcon name="loader" className={uploadStyles.spinner} />
              ) : null}
              {text.form.write}
            </button>
            <button type="button" className={uploadStyles.textButton} onClick={close}>
              {text.form.cancel}
            </button>
          </div>
          <ActionError message={error} />
        </>
      ) : null}

      {step.kind === "draft" ? (
        <>
          <h2 id="magic-write-title" className={styles.title}>
            {text.draft.title}
          </h2>
          <h3 className={styles.label}>{text.draft.yourBullet}</h3>
          <p id="magic-write-bullet" className={`${styles.quote} ${styles.after}`}>
            {step.change.draft_text}
          </p>
          {step.placements.length > 0 ? (
            <>
              <label
                id="magic-write-where-label"
                className={mwStyles.fieldLabel}
                htmlFor="magic-write-where"
              >
                {text.draft.where}
              </label>
              <PlacementPicker
                id="magic-write-where"
                labelId="magic-write-where-label"
                placements={step.placements}
                value={entryId}
                placeholder={text.draft.choose}
                onValueChange={(value) => {
                  setEntryId(value);
                  setError(undefined);
                }}
                disabled={busy !== undefined}
                // With nothing picked yet, focus starts here: "Add to my CV" waits for a place.
                autoFocusTarget={entryId === ""}
                describedBy={
                  firstPlacement(step.placements, step.suggestedEntryId, pickedEntry) !== ""
                    ? "magic-write-suggested"
                    : undefined
                }
              />
              {firstPlacement(step.placements, step.suggestedEntryId, pickedEntry) !== "" ? (
                <p id="magic-write-suggested" className={styles.helper}>
                  {/* No dates typed in the short form: the place came from the keyword popup. */}
                  {place !== undefined ? text.draft.suggestedPlace : text.draft.suggested}
                </p>
              ) : null}
            </>
          ) : null}
          <p className={styles.fromCv}>
            <FieldIcon name="shieldCheck" />
            {text.draft.fromAnswers}
          </p>
          <div className={styles.buttons}>
            {/* An approve needs the place the bullet goes (the contract requires entry_id). */}
            <button
              type="button"
              className={uploadStyles.primary}
              onClick={() => void add()}
              disabled={entryId === "" || busy !== undefined}
              aria-busy={busy === "add" ? true : undefined}
              data-autofocus
            >
              {busy === "add" ? <FieldIcon name="loader" className={uploadStyles.spinner} /> : null}
              {text.draft.add}
            </button>
            <button
              type="button"
              className={uploadStyles.textButton}
              onClick={() => copy(step.change.draft_text)}
            >
              {text.draft.copy}
            </button>
          </div>
          <ActionError message={error} />
          <div className={styles.another}>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => void write("another")}
              disabled={busy !== undefined}
              aria-busy={busy === "another" ? true : undefined}
            >
              <span>{text.draft.tryAnother}</span>
            </button>
          </div>
        </>
      ) : null}

      {step.kind === "failed" ? (
        <>
          <h2 id="magic-write-title" className={styles.title}>
            {text.failed.title}
          </h2>
          <p className={styles.failedHeading}>
            <FieldIcon name="alert" />
            {text.failed.heading}
          </p>
          <p className={styles.intro}>{text.failed.body}</p>
          <div className={styles.buttons}>
            <button
              type="button"
              className={uploadStyles.primary}
              onClick={() => void write("write")}
              disabled={busy !== undefined}
              aria-busy={busy === "write" ? true : undefined}
              data-autofocus
            >
              {busy === "write" ? (
                <FieldIcon name="loader" className={uploadStyles.spinner} />
              ) : null}
              {text.failed.tryAgain}
            </button>
            <button
              type="button"
              className={uploadStyles.textButton}
              onClick={() => setStep({ kind: "form" })}
              disabled={busy !== undefined}
            >
              {text.failed.editAnswers}
            </button>
          </div>
          <ActionError message={error} />
        </>
      ) : null}
    </Popup>
  );
}

/** C9 Magic Write locked (Free): the labeled example, and no request at all. */
export function MagicWriteLockedPopup({ onClose }: { onClose: () => void }) {
  const text = getContent("app/magic-write").locked;
  return (
    <Popup labelledBy="magic-write-locked-title" onClose={onClose} focusKey="locked">
      <h2 id="magic-write-locked-title" className={`${styles.title} ${mwStyles.lockedTitle}`}>
        {text.title}
        <span className={resultStyles.proTag}>
          <FieldIcon name="lock" />
          <span aria-hidden="true">{text.pro}</span>
          <span className={scanStyles.visuallyHidden}>{text.proLabel}</span>
        </span>
      </h2>
      <p className={styles.intro}>{text.intro}</p>
      <h3 className={styles.label}>{text.example}</h3>
      <p className={mwStyles.exampleLabel}>{text.youTellUs}</p>
      <p className={`${styles.quote} ${mwStyles.exampleQuote}`}>{text.exampleFacts}</p>
      <p className={mwStyles.exampleLabel}>{text.magicWriteWrites}</p>
      <p className={`${styles.quote} ${mwStyles.exampleQuote} ${styles.after}`}>
        {text.exampleBullet}
      </p>
      <p className={styles.note}>{text.note}</p>
      <div className={styles.buttons}>
        {/* Off until billing exists (Build Plan Phase 5): it leads nowhere yet. */}
        <button type="button" className={uploadStyles.primary} disabled>
          {text.unlock}
        </button>
        <button type="button" className={uploadStyles.textButton} onClick={onClose} data-autofocus>
          {text.later}
        </button>
      </div>
    </Popup>
  );
}

/** A missing keyword as the C2 popup shows it: the keyword, its group and the server's reason. */
/** The rail row that opens Magic Write: PRO with a chevron, Free with the PRO tag (C9). */
export function MagicWriteRow({
  plan,
  open,
  chevron,
  onOpen,
  paused = false,
}: {
  plan: AutoFixPlan;
  open: boolean;
  chevron: boolean;
  /** The PRO fair-use pause (D2): the row is off. */
  paused?: boolean;
  onOpen: (opener: HTMLElement) => void;
}) {
  const text = getContent("app/results").leftRail;
  return (
    <button
      type="button"
      className={`${styles.railRow} ${mwStyles.magicRow} ${paused ? pauseStyles.pausedText : ""}`}
      // While paused (D2) it starts nothing; the banner's line says why.
      aria-disabled={paused ? true : undefined}
      aria-describedby={paused ? PAUSE_REASON_ID : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      onClick={(event) => onOpen(event.currentTarget)}
    >
      <FieldIcon name="sparkles" />
      <span className={`${styles.railRowLabel} ${mwStyles.rowLabel}`}>{text.magicWrite}</span>
      {plan === "free" ? (
        <span className={resultStyles.proTag}>
          <FieldIcon name="lock" />
          <span aria-hidden="true">{text.pro}</span>
          <span className={scanStyles.visuallyHidden}>
            {getContent("app/magic-write").locked.proLabel}
          </span>
        </span>
      ) : chevron ? (
        <FieldIcon name="chevronRight" />
      ) : null}
    </button>
  );
}

/** B3 PRO "Weak area: no numbers": opens Magic Write from the weak area. */
export function WeakAreaCard({
  onWrite,
  paused = false,
}: {
  onWrite: (opener: HTMLElement) => void;
  /** The PRO fair-use pause (D2): the button is off. */
  paused?: boolean;
}) {
  const text = getContent("app/results").middleDetail.weakArea;
  return (
    <div className={mwStyles.weakArea}>
      <p className={mwStyles.weakTitle}>
        <FieldIcon name="sparkles" />
        {text.title}
      </p>
      <p className={mwStyles.weakBody}>{text.body}</p>
      <button
        type="button"
        className={`${uploadStyles.primary} ${mwStyles.weakButton} ${paused ? pauseStyles.paused : ""}`}
        aria-disabled={paused ? true : undefined}
        aria-describedby={paused ? PAUSE_REASON_ID : undefined}
        onClick={(event) => {
          if (!paused) onWrite(event.currentTarget);
        }}
      >
        {text.write}
      </button>
    </div>
  );
}
