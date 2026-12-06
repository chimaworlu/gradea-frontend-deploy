"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  MAGIC_WRITE_FACT_MAX_LENGTH,
  type MagicWriteChange,
  type PlacementTarget,
  type ReplacedLine,
} from "../../lib/api/shared";
import { fillPlaceholders, getContent } from "../../lib/content";
import { problemText, type AutoFixPlan } from "../../lib/scan/autofix";
import {
  approveBody,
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
import formStyles from "../auth/form.module.css";
import scanStyles from "../scan/scan.module.css";
import uploadStyles from "../scan/upload.module.css";
import styles from "./autofix.module.css";
import mwStyles from "./magic-write.module.css";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import kpStyles from "./keyword-popups.module.css";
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
  className = "",
  scrimClassName = "",
  scrimStyle,
  onScrimPress,
  children,
}: {
  labelledBy: string;
  onClose: () => void;
  closeDisabled?: boolean;
  /** Focus moves to the step's main control each time this changes. */
  focusKey: string;
  /** A popup's own size, such as the narrower B7 Get PRO. */
  className?: string;
  /** A popover's own backdrop, such as B7 hung under the top bar's Get PRO on desktop. */
  scrimClassName?: string;
  scrimStyle?: CSSProperties;
  /** A press on the backdrop itself, outside the popup. */
  onScrimPress?: () => void;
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
    <div
      className={`${uploadStyles.scrim} ${scrimClassName}`}
      style={scrimStyle}
      onKeyDown={onKeyDown}
      onMouseDown={(event) => {
        if (event.target !== event.currentTarget || onScrimPress === undefined) return;
        // Keeps the browser from moving focus to the page, so closing can give it back.
        event.preventDefault();
        onScrimPress();
      }}
    >
      <div
        ref={dialog}
        className={`${uploadStyles.popup} ${styles.popup} ${className}`}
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
      replaces: ReplacedLine | null;
    }
  // `message`: the bullet was almost the line again (magic_write_no_improvement).
  | { kind: "failed"; message?: string };

/** "Replace this line" or "Add as a new line"; a bullet with no line to replace always adds. */
type DraftMode = "replace" | "add";

function firstMode(step: MagicWriteStep | undefined): DraftMode {
  return step?.kind === "draft" && step.replaces !== null ? "replace" : "add";
}

const WHAT_ID = "magic-write-what";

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
  const [mode, setMode] = useState<DraftMode>(firstMode(initialStep));
  const [busy, setBusy] = useState<"write" | "add" | "another" | undefined>(undefined);
  const [error, setError] = useState<string | undefined>(undefined);
  // magic_write_same_as_line: under "What did you do?", which takes focus once it is typable.
  const [whatError, setWhatError] = useState<string | undefined>(undefined);
  const focusWhat = useRef(false);
  const open = useRef(true);

  useEffect(() => {
    if (busy !== undefined || !focusWhat.current) return;
    focusWhat.current = false;
    document.getElementById(WHAT_ID)?.focus();
  }, [busy, whatError]);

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
    // A new answer replaces any earlier "same as your line" under the field.
    setWhatError(undefined);
    const outcome = magicWriteOutcome(
      await requestMagicWrite(scanSessionId, magicWriteBody(start, answers)),
    );
    // Every answer, refused or not, can change the fair-use count: the page reads it again.
    onSettled?.();
    if (!open.current) return;
    setBusy(undefined);
    if (outcome.kind === "draft") {
      setEntryId(firstPlacement(outcome.placements, outcome.suggestedEntryId, pickedEntry));
      setMode(outcome.replaces !== null ? "replace" : "add");
      setStep(outcome);
      return;
    }
    if (outcome.kind === "failed") {
      setStep({ kind: "failed" });
      return;
    }
    // The answers stay as typed in both cases.
    if (outcome.kind === "sameAsLine") {
      focusWhat.current = true;
      setWhatError(outcome.message);
      setStep({ kind: "form" });
      return;
    }
    if (outcome.kind === "noImprovement") {
      setStep({ kind: "failed", message: outcome.message });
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
    if (step.kind !== "draft" || busy !== undefined) return;
    const replacing = step.replaces !== null && mode === "replace";
    if (!replacing && entryId === "") return;
    setBusy("add");
    setError(undefined);
    const result = await approveMagicWrite(
      scanSessionId,
      step.change.change_id,
      approveBody(
        replacing ? { mode: "replace" } : { mode: "add", entryId },
        step.replaces !== null,
      ),
    );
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
                className={`${mwStyles.input} ${field === "what" && whatError !== undefined ? formStyles.invalid : ""}`}
                type="text"
                value={answers[field]}
                onChange={(event) => {
                  const value = event.target.value;
                  setAnswers((current) => ({ ...current, [field]: value }));
                  setError(undefined);
                  if (field === "what") setWhatError(undefined);
                }}
                maxLength={MAGIC_WRITE_FACT_MAX_LENGTH}
                readOnly={busy !== undefined}
                autoComplete="off"
                required={field === "what"}
                aria-invalid={field === "what" && whatError !== undefined ? true : undefined}
                aria-describedby={
                  field === "what" && whatError !== undefined
                    ? `${WHAT_ID}-error`
                    : index === ANSWER_FIELDS.length - 1
                      ? "magic-write-helper"
                      : undefined
                }
                data-autofocus={index === 0 ? true : undefined}
              />
              {field === "what" ? (
                <p id={`${WHAT_ID}-error`} className={`${formStyles.error} ${mwStyles.fieldError}`}>
                  {whatError ?? ""}
                </p>
              ) : null}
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
          {/* From a flagged line (4 Dec): the line it replaces by default, small and muted. */}
          {step.replaces !== null ? (
            <>
              <h3 className={styles.label}>{text.draft.replaces}</h3>
              <p className={mwStyles.replacedLine}>{step.replaces.text}</p>
            </>
          ) : null}
          <h3 className={styles.label}>{text.draft.yourBullet}</h3>
          <p id="magic-write-bullet" className={`${styles.quote} ${styles.after}`}>
            {step.change.draft_text}
          </p>
          {/* Replace or add: offered only when there is a job or project to add it under. */}
          {step.replaces !== null && step.placements.length > 0 ? (
            <fieldset
              className={mwStyles.whereChoice}
              aria-disabled={busy !== undefined ? true : undefined}
            >
              <legend id="magic-write-where-label" className={mwStyles.whereLegend}>
                {text.draft.where}
              </legend>
              <div className={kpStyles.placeList}>
                {(["replace", "add"] as const).map((option) => (
                  <label
                    key={option}
                    className={`${kpStyles.place} ${option === mode ? kpStyles.placeSelected : ""}`}
                  >
                    <input
                      type="radio"
                      name="magic-write-mode"
                      className={kpStyles.radio}
                      value={option}
                      checked={option === mode}
                      onChange={() => {
                        if (busy !== undefined) return;
                        setMode(option);
                        setError(undefined);
                      }}
                    />
                    <span className={kpStyles.placeLabel}>
                      {option === "replace" ? text.draft.replaceLine : text.draft.addLine}
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {step.placements.length > 0 && (step.replaces === null || mode === "add") ? (
            <>
              {step.replaces === null ? (
                <label
                  id="magic-write-where-label"
                  className={mwStyles.fieldLabel}
                  htmlFor="magic-write-where"
                >
                  {text.draft.where}
                </label>
              ) : null}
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
            {/* Adding needs the place the bullet goes (entry_id); replacing needs none. */}
            <button
              type="button"
              className={uploadStyles.primary}
              onClick={() => void add()}
              disabled={
                (entryId === "" && !(step.replaces !== null && mode === "replace")) ||
                busy !== undefined
              }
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
            {step.message ?? text.failed.heading}
          </p>
          <p className={styles.intro}>{text.failed.body}</p>
          {step.message === undefined ? (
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
          ) : (
            // The same answers would give the same line: editing them is the way on.
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => setStep({ kind: "form" })}
                data-autofocus
              >
                {text.failed.editAnswers}
              </button>
            </div>
          )}
          <ActionError message={error} />
        </>
      ) : null}
    </Popup>
  );
}

/**
 * C9 Magic Write locked (Free): the labeled example, and no request at all. "Unlock with PRO"
 * opens B7 Get PRO over it, and focus comes back to the button when B7 closes.
 */
export function MagicWriteLockedPopup({
  onClose,
  onUnlock,
}: {
  onClose: () => void;
  onUnlock: (opener: HTMLElement) => void;
}) {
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
        <button
          type="button"
          className={uploadStyles.primary}
          aria-haspopup="dialog"
          onClick={(event) => onUnlock(event.currentTarget)}
        >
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
