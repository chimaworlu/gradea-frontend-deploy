"use client";

import {
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  AUTOFIX_FACT_MAX_LENGTH,
  type AutoFixChange,
  type CvPanelSection,
  type WorkingCopyChange,
} from "../../lib/api/shared";
import { fillPlaceholders, getContent } from "../../lib/content";
import {
  autoFixCategory,
  autoFixOutcome,
  autoFixPlan,
  changedLines,
  cvLinesById,
  fixedInCode,
  freeTrial,
  problemText,
  requestAutoFix,
  respondAutoFix,
  undoChange,
  withApproved,
  withoutChange,
  type AutoFixButtonState,
  type AutoFixLine,
  type AutoFixPlan,
  type FreeTrial,
} from "../../lib/scan/autofix";
import type { Viewer } from "../../lib/scan/upload";
import { FieldIcon } from "../icons/FieldIcon";
import uploadStyles from "../scan/upload.module.css";
import styles from "./autofix.module.css";
import resultStyles from "./results.module.css";

// AutoFix on B3 and C1 (Build Plan Phase 4, PRD Section 13): the C3 to C6 popup, the Changes made
// popup and the pieces on the page. A line's text, a draft and a typed fact live in this page's
// memory only and go out in the AutoFix requests alone (PRD Section 19).

const FOCUSABLE =
  "button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex='-1'])";

/** Keeps Tab inside a popup: from the last control to the first, and back. */
function keepFocusInside(event: KeyboardEvent<HTMLElement>, dialog: HTMLElement | null) {
  if (event.key !== "Tab" || dialog === null) return;
  const focusable = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
  const first = focusable[0];
  const last = focusable[focusable.length - 1];
  if (first === undefined || last === undefined) return;
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/** The id of a line card, so focus can go back to it once its button is gone. */
export function lineCardId(lineId: string): string {
  return `line-card-${lineId}`;
}

/** What the page's cards, rail and CV panel need from AutoFix. */
export type AutoFixContext = {
  plan: AutoFixPlan;
  trial: FreeTrial;
  /** The approved text of each changed line, by line id. */
  changed: ReadonlyMap<string, string>;
  /** "No problem. Pick another flagged line." after "I don't know" (C5). */
  dontKnow: boolean;
  changesOpen: boolean;
  /** Opens the popup for a line; focus goes back to the opener when it closes. */
  start: (line: AutoFixLine, opener: HTMLElement) => void;
  dismissDontKnow: () => void;
  openChanges: (opener: HTMLElement) => void;
};

/**
 * The AutoFix state of one results page: the working copy (from the result, then changed by
 * "Use this version" and Undo), the Free try (from the result, then spent on this page) and the
 * open popup. PRO has no try to spend, so trialUsed changes nothing there.
 */
export function useAutoFix({
  scanSessionId,
  viewer,
  initialWorkingCopy,
  trialUsed,
  cv,
}: {
  scanSessionId: string;
  viewer: Viewer | undefined;
  initialWorkingCopy: readonly WorkingCopyChange[];
  /** The result's autofix_trial_used. */
  trialUsed: boolean;
  cv: readonly CvPanelSection[];
}): { context: AutoFixContext; popups: ReactNode } {
  const plan = autoFixPlan(viewer);
  const [workingCopy, setWorkingCopy] = useState<WorkingCopyChange[]>([...initialWorkingCopy]);
  const [usedHere, setUsedHere] = useState(false);
  const [active, setActive] = useState<{ line: AutoFixLine; confirm: boolean } | undefined>(
    undefined,
  );
  const [dontKnow, setDontKnow] = useState(false);
  const [changesOpen, setChangesOpen] = useState(false);
  // Where focus goes back to once a popup closes: the button that opened it, or the line card.
  // Kept here, not read from the page's focus, because a click does not focus a button in every
  // browser.
  const returnFocus = useRef<{ opener: HTMLElement; lineId: string | undefined } | undefined>(
    undefined,
  );
  // A Free draft shown in the open popup spends the try; the page shows that once it closes, as
  // the C4 frames keep "Try AutoFix free" behind the popup.
  const spentInPopup = useRef(false);
  const trial = freeTrial(workingCopy, usedHere, trialUsed);
  const changed = useMemo(() => changedLines(workingCopy), [workingCopy]);
  const lines = useMemo(() => cvLinesById(cv), [cv]);

  useEffect(() => {
    if (active !== undefined || changesOpen) return;
    const target = returnFocus.current;
    if (target === undefined) return;
    returnFocus.current = undefined;
    const opener = target.opener;
    if (opener.isConnected && !opener.hasAttribute("disabled")) {
      opener.focus();
    } else if (target.lineId !== undefined) {
      document.getElementById(lineCardId(target.lineId))?.focus();
    }
  }, [active, changesOpen]);

  const context: AutoFixContext = {
    plan,
    trial,
    changed,
    dontKnow,
    changesOpen,
    start: (line, opener) => {
      returnFocus.current = { opener, lineId: line.lineId };
      setDontKnow(false);
      // A Free user confirms the one try first (C3); PRO goes straight to the draft.
      setActive({ line, confirm: plan === "free" });
    },
    dismissDontKnow: () => setDontKnow(false),
    openChanges: (opener) => {
      returnFocus.current = { opener, lineId: undefined };
      setChangesOpen(true);
    },
  };

  const popups = (
    <>
      {active !== undefined ? (
        <AutoFixPopup
          key={active.line.lineId}
          scanSessionId={scanSessionId}
          line={active.line}
          plan={plan}
          confirmFirst={active.confirm}
          onDraftShown={() => {
            if (plan === "free") spentInPopup.current = true;
          }}
          onTrialUsed={() => setUsedHere(true)}
          onApproved={(change) => setWorkingCopy((current) => withApproved(current, change))}
          onDontKnow={() => setDontKnow(true)}
          onClose={() => {
            if (spentInPopup.current) setUsedHere(true);
            spentInPopup.current = false;
            setActive(undefined);
          }}
        />
      ) : null}
      {changesOpen ? (
        <ChangesMadePopup
          scanSessionId={scanSessionId}
          changes={workingCopy}
          lines={lines}
          onUndone={(changeId) => setWorkingCopy((current) => withoutChange(current, changeId))}
          onClose={() => setChangesOpen(false)}
        />
      ) : null}
    </>
  );

  return { context, popups };
}

/** The popup's steps (C3 to C6). */
export type AutoFixStep =
  | { kind: "confirm" }
  | { kind: "loading" }
  | { kind: "draft"; change: AutoFixChange; freeTriesLeft: number | null }
  | { kind: "question"; question: string }
  | { kind: "failed" }
  | { kind: "error"; message: string };

/**
 * The AutoFix popup for one line: C3 confirm (Free), the C4 loading and draft states, the C5
 * question and C6 failed. A late answer after the popup is closed is dropped.
 */
export function AutoFixPopup({
  scanSessionId,
  line,
  plan,
  confirmFirst,
  onDraftShown,
  onTrialUsed,
  onApproved,
  onDontKnow,
  onClose,
  initialStep,
}: {
  scanSessionId: string;
  line: AutoFixLine;
  plan: AutoFixPlan;
  confirmFirst: boolean;
  onDraftShown: () => void;
  onTrialUsed: () => void;
  onApproved: (change: AutoFixChange) => void;
  onDontKnow: () => void;
  onClose: () => void;
  /** Opens on a given step; for rendering each state on its own in tests. */
  initialStep?: AutoFixStep;
}) {
  const text = getContent("app/autofix");
  const [step, setStep] = useState<AutoFixStep>(
    initialStep ?? (confirmFirst ? { kind: "confirm" } : { kind: "loading" }),
  );
  const [busy, setBusy] = useState<"use" | "reject" | undefined>(undefined);
  const [actionError, setActionError] = useState<string | undefined>(undefined);
  const [answer, setAnswer] = useState("");
  const dialog = useRef<HTMLDivElement>(null);
  const open = useRef(true);
  // The facts sent with the last request, so Try again and Try another version send them again.
  const facts = useRef<string[] | undefined>(undefined);
  const started = useRef(false);

  async function ask(withFacts: string[] | undefined) {
    facts.current = withFacts;
    setStep({ kind: "loading" });
    setActionError(undefined);
    const outcome = autoFixOutcome(
      await requestAutoFix(scanSessionId, line.lineId, {
        facts: withFacts,
        category: autoFixCategory(plan, line),
      }),
    );
    if (!open.current) return;
    switch (outcome.kind) {
      case "draft":
        onDraftShown();
        setStep({ kind: "draft", change: outcome.change, freeTriesLeft: outcome.freeTriesLeft });
        return;
      case "question":
        setAnswer("");
        setStep({ kind: "question", question: outcome.question });
        return;
      case "failed":
        setStep({ kind: "failed" });
        return;
      case "trialUsed":
        onTrialUsed();
        setStep({ kind: "error", message: outcome.message });
        return;
      case "error":
        setStep({ kind: "error", message: outcome.message });
        return;
    }
  }

  // PRO asks for the draft as the popup opens; Free first confirms the try (C3).
  const askFirst = useEffectEvent(() => {
    if (started.current || initialStep !== undefined || confirmFirst) return;
    started.current = true;
    void ask(undefined);
  });

  useEffect(() => {
    open.current = true;
    askFirst();
    return () => {
      open.current = false;
    };
  }, []);

  // Each step puts focus on its main action, or on the close button while it loads.
  useEffect(() => {
    const target =
      dialog.current?.querySelector<HTMLElement>("[data-autofocus]") ??
      dialog.current?.querySelector<HTMLElement>(FOCUSABLE);
    target?.focus();
  }, [step.kind]);

  async function decide(decision: "approve" | "reject") {
    if (step.kind !== "draft" || busy !== undefined) return;
    setBusy(decision === "approve" ? "use" : "reject");
    setActionError(undefined);
    const result = await respondAutoFix(
      scanSessionId,
      line.lineId,
      step.change.change_id,
      decision,
    );
    if (!open.current) return;
    setBusy(undefined);
    if (result.kind !== "ok") {
      setActionError(problemText(result));
      return;
    }
    if (decision === "approve") onApproved(result.data.change);
    onClose();
  }

  function close() {
    if (busy === undefined) onClose();
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      close();
      return;
    }
    keepFocusInside(event, dialog.current);
  }

  const closeButton = (
    <button
      type="button"
      className={uploadStyles.popupClose}
      onClick={close}
      disabled={busy !== undefined}
      aria-label={text.close}
    >
      <FieldIcon name="close" />
    </button>
  );

  return (
    <div className={uploadStyles.scrim} onKeyDown={onKeyDown}>
      <div
        ref={dialog}
        className={`${uploadStyles.popup} ${styles.popup}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="autofix-title"
        aria-busy={step.kind === "loading" ? true : undefined}
      >
        {closeButton}
        {step.kind === "confirm" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.trialConfirm.title}
            </h2>
            <p className={styles.intro}>{text.trialConfirm.intro}</p>
            <LineQuote line={line} />
            <p className={styles.note}>{text.trialConfirm.note}</p>
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => void ask(undefined)}
                data-autofocus
              >
                {text.trialConfirm.rewrite}
              </button>
              <button type="button" className={uploadStyles.textButton} onClick={close}>
                {text.trialConfirm.cancel}
              </button>
            </div>
          </>
        ) : null}

        {step.kind === "loading" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.loading.title}
            </h2>
            <p className={styles.checking} role="status">
              <FieldIcon name="loader" className={uploadStyles.spinner} />
              {text.loading.checking}
            </p>
            <p className={styles.time}>{text.loading.time}</p>
          </>
        ) : null}

        {step.kind === "draft" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.draft.title}
            </h2>
            <h3 className={styles.label}>{text.draft.before}</h3>
            <p className={styles.quote}>{step.change.original_text}</p>
            <h3 className={styles.label}>{text.draft.after}</h3>
            <p className={`${styles.quote} ${styles.after}`}>{step.change.draft_text}</p>
            <p className={styles.fromCv}>
              <FieldIcon name="shieldCheck" />
              {text.draft.fromCv}
            </p>
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => void decide("approve")}
                disabled={busy !== undefined}
                aria-busy={busy === "use" ? true : undefined}
                data-autofocus
              >
                {busy === "use" ? (
                  <FieldIcon name="loader" className={uploadStyles.spinner} />
                ) : null}
                {text.draft.use}
              </button>
              <button
                type="button"
                className={uploadStyles.textButton}
                onClick={() => void decide("reject")}
                disabled={busy !== undefined}
                aria-busy={busy === "reject" ? true : undefined}
              >
                {text.draft.reject}
              </button>
            </div>
            <ActionError message={actionError} />
            {/* A draft made in code is the same every time: no other version to ask for. */}
            {step.freeTriesLeft === 0 ? (
              <p className={styles.triesNote}>{text.draft.noTriesLeft}</p>
            ) : fixedInCode(line) ? null : (
              <div className={styles.another}>
                <button
                  type="button"
                  className={styles.secondary}
                  onClick={() => void ask(facts.current)}
                  disabled={busy !== undefined}
                >
                  <span>{text.draft.tryAnother}</span>
                </button>
                {step.freeTriesLeft !== null ? (
                  <span className={styles.triesLeft}>
                    {fillPlaceholders(
                      step.freeTriesLeft === 1
                        ? text.draft.triesLeft.one
                        : text.draft.triesLeft.other,
                      { count: step.freeTriesLeft },
                    )}
                  </span>
                ) : null}
              </div>
            )}
          </>
        ) : null}

        {step.kind === "question" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.question.title}
            </h2>
            <p className={styles.intro}>{text.question.intro}</p>
            <LineQuote line={line} />
            <label className={styles.questionLabel} htmlFor="autofix-fact">
              {step.question}
            </label>
            <input
              id="autofix-fact"
              className={styles.input}
              type="text"
              value={answer}
              onChange={(event) => setAnswer(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && answer.trim() !== "") void ask([answer.trim()]);
              }}
              placeholder={text.question.placeholder}
              maxLength={AUTOFIX_FACT_MAX_LENGTH}
              autoComplete="off"
              aria-describedby="autofix-fact-helper"
              data-autofocus
            />
            <p id="autofix-fact-helper" className={styles.helper}>
              {text.question.helper}
            </p>
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => void ask([answer.trim()])}
                disabled={answer.trim() === ""}
              >
                {text.question.rewrite}
              </button>
              <button
                type="button"
                className={uploadStyles.textButton}
                onClick={() => {
                  onDontKnow();
                  onClose();
                }}
              >
                {text.question.dontKnow}
              </button>
            </div>
          </>
        ) : null}

        {step.kind === "failed" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.failed.title}
            </h2>
            <p className={styles.failedHeading}>
              <FieldIcon name="alert" />
              {text.failed.heading}
            </p>
            <p className={styles.intro}>
              {plan === "free" ? `${text.failed.body} ${text.failed.freeTry}` : text.failed.body}
            </p>
            <p className={styles.originalLabel}>{text.failed.originalLine}</p>
            <p className={styles.originalText}>{line.text}</p>
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => void ask(facts.current)}
                data-autofocus
              >
                {text.failed.tryAgain}
              </button>
              <button type="button" className={uploadStyles.textButton} onClick={close}>
                {text.failed.close}
              </button>
            </div>
          </>
        ) : null}

        {step.kind === "error" ? (
          <>
            <h2 id="autofix-title" className={styles.title}>
              {text.failed.title}
            </h2>
            <ActionError message={step.message} />
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.textButton}
                onClick={close}
                data-autofocus
              >
                {text.failed.close}
              </button>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

/** The line being fixed: its place on the CV and its own words, with the flagged edge. */
function LineQuote({ line }: { line: AutoFixLine }) {
  return (
    <div className={styles.quote}>
      {line.meta !== "" ? <span className={styles.quoteMeta}>{line.meta}</span> : null}
      <span>{line.text}</span>
    </div>
  );
}

function ActionError({ message }: { message: string | undefined }) {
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

/**
 * B3 "Changes made": every approved change, oldest first, with Undo. The line's original text
 * comes from the CV, which the working copy never changes.
 */
export function ChangesMadePopup({
  scanSessionId,
  changes,
  lines,
  onUndone,
  onClose,
}: {
  scanSessionId: string;
  changes: readonly WorkingCopyChange[];
  lines: ReadonlyMap<string, AutoFixLine>;
  onUndone: (changeId: string) => void;
  onClose: () => void;
}) {
  const text = getContent("app/results").changesMade;
  const dialog = useRef<HTMLDivElement>(null);
  const [undoing, setUndoing] = useState<string | undefined>(undefined);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const open = useRef(true);

  useEffect(() => {
    open.current = true;
    dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      open.current = false;
    };
  }, []);

  async function undo(changeId: string) {
    if (undoing !== undefined) return;
    setUndoing(changeId);
    setErrors((current) => ({ ...current, [changeId]: "" }));
    const result = await undoChange(scanSessionId, changeId);
    if (!open.current) return;
    setUndoing(undefined);
    if (result.kind === "ok") {
      onUndone(changeId);
      dialog.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
      return;
    }
    setErrors((current) => ({ ...current, [changeId]: problemText(result) }));
  }

  return (
    <div
      className={uploadStyles.scrim}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          onClose();
          return;
        }
        keepFocusInside(event, dialog.current);
      }}
    >
      <div
        ref={dialog}
        className={`${uploadStyles.popup} ${styles.popup} ${styles.changesPopup}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="changes-title"
      >
        <button
          type="button"
          className={uploadStyles.popupClose}
          onClick={onClose}
          aria-label={text.close}
        >
          <FieldIcon name="close" />
        </button>
        <h2 id="changes-title" className={styles.title}>
          {text.title}
        </h2>
        <p className={styles.intro}>{text.intro}</p>
        {changes.length === 0 ? (
          <p className={styles.intro}>{text.empty}</p>
        ) : (
          <ul className={styles.changes}>
            {changes.map((change) => {
              const original = lines.get(change.line_id);
              const error = errors[change.change_id];
              return (
                <li key={change.change_id} className={styles.change}>
                  <span className={styles.quoteMeta}>
                    {fillPlaceholders(text.source, { line: original?.meta ?? "" })}
                  </span>
                  {original !== undefined ? (
                    <>
                      <span className={styles.changeLabel}>{text.before}</span>
                      <span className={styles.changeText}>{original.text}</span>
                    </>
                  ) : null}
                  <span className={styles.changeLabel}>{text.after}</span>
                  <span className={styles.changeText}>{change.text}</span>
                  <button
                    type="button"
                    className={`${styles.secondary} ${styles.undo}`}
                    onClick={() => void undo(change.change_id)}
                    disabled={undoing !== undefined}
                    aria-busy={undoing === change.change_id ? true : undefined}
                  >
                    <span>{text.undo}</span>
                  </button>
                  <ActionError message={error === undefined || error === "" ? undefined : error} />
                </li>
              );
            })}
          </ul>
        )}
        <div className={styles.closeRow}>
          <button type="button" className={uploadStyles.textButton} onClick={onClose}>
            {text.close}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The rail card for a Free user's one try: "Try AutoFix free", or used (C3, C4 Applied). */
export function TrialCard({ trial }: { trial: FreeTrial }) {
  const text = getContent("app/results").leftRail.autofixTrial;
  if (trial === "available") {
    return (
      <div className={styles.trialCard}>
        <p className={styles.trialTitle}>{text.available.title}</p>
        <p className={styles.trialBody}>{text.available.body}</p>
        <button
          type="button"
          className={`${styles.secondary} ${styles.trialButton}`}
          onClick={() => {
            // "Pick a line": to the first flagged line's AutoFix button.
            const first = document.querySelector<HTMLElement>("[data-autofix='ready']");
            if (first === null) return;
            const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            first.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
            first.focus({ preventScroll: true });
          }}
        >
          <span>{text.available.pickLine}</span>
        </button>
      </div>
    );
  }
  return (
    <div className={styles.trialCard}>
      <p className={styles.trialTitle}>{text.used.title}</p>
      <p className={styles.trialBody}>{text.used.body}</p>
      {/* Off until billing exists (Build Plan Phase 5): it leads nowhere yet. */}
      <button type="button" className={`${styles.secondary} ${styles.trialButton}`} disabled>
        <span>{text.used.seePlans}</span>
      </button>
    </div>
  );
}

/** The rail row that opens Changes made (PRO). */
export function ChangesMadeButton({ context }: { context: AutoFixContext }) {
  const text = getContent("app/results").leftRail;
  return (
    <button
      type="button"
      className={styles.railRow}
      aria-haspopup="dialog"
      aria-expanded={context.changesOpen}
      onClick={(event) => context.openChanges(event.currentTarget)}
    >
      <FieldIcon name="undo" />
      <span className={styles.railRowLabel}>{text.changesMade}</span>
      <FieldIcon name="chevronRight" />
    </button>
  );
}

/** "No problem. Pick another flagged line." above the lines, after "I don't know" (C5). */
export function DontKnowNote({ context }: { context: AutoFixContext }) {
  const text = getContent("app/autofix").dontKnow;
  if (!context.dontKnow) return null;
  return (
    <div className={styles.dontKnow} role="status">
      <p className={styles.dontKnowTitle}>{text.title}</p>
      <button
        type="button"
        className={styles.dontKnowClose}
        onClick={context.dismissDontKnow}
        aria-label={text.dismiss}
      >
        <FieldIcon name="close" />
      </button>
    </div>
  );
}

/**
 * A flagged line or a line to tailor, as a card. The card picks the line on the CV; the AutoFix
 * button sits inside it as its own control. Once changed, the card shows the approved text and
 * "Updated in your CV copy." (C4 Applied).
 */
export function LineCard({
  line,
  reason,
  pressed,
  describedBy,
  onSelect,
  changedText,
  button,
  onAutoFix,
}: {
  line: AutoFixLine;
  reason: string;
  pressed: boolean;
  describedBy: string;
  onSelect: () => void;
  changedText: string | undefined;
  button: AutoFixButtonState;
  onAutoFix: (opener: HTMLElement) => void;
}) {
  const text = getContent("app/results").middleDetail;
  const changed = changedText !== undefined;
  const withAction = !changed && button !== "none";
  return (
    <li className={styles.lineItem}>
      <button
        id={lineCardId(line.lineId)}
        type="button"
        className={`${resultStyles.lineCard} ${withAction ? styles.withAction : ""} ${changed ? styles.applied : ""}`}
        aria-pressed={pressed}
        aria-describedby={describedBy}
        onClick={onSelect}
      >
        <span className={resultStyles.lineSection}>{line.meta}</span>
        <span className={resultStyles.lineText}>{changed ? changedText : line.text}</span>
        {changed ? (
          <span className={styles.updated}>
            <FieldIcon name="check" />
            {text.updated}
          </span>
        ) : (
          <span className={resultStyles.lineReason}>{reason}</span>
        )}
      </button>
      {withAction && button === "ready" ? (
        <button
          type="button"
          className={`${styles.secondary} ${styles.lineAction}`}
          onClick={(event) => onAutoFix(event.currentTarget)}
          data-autofix="ready"
        >
          <span>{text.autofix}</span>
        </button>
      ) : null}
      {withAction && button === "locked" ? (
        // Off until billing exists (Build Plan Phase 5): locked to PRO, as in C4 Applied.
        <button
          type="button"
          className={`${styles.secondary} ${styles.lineAction}`}
          disabled
          aria-label={text.autofixLocked}
        >
          <span className={styles.lockedLabel}>
            <FieldIcon name="lock" />
            {text.autofix}
            <span className={resultStyles.proTag}>{getContent("app/results").leftRail.pro}</span>
          </span>
        </button>
      ) : null}
    </li>
  );
}
