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
  AUTOFIX_LINK_MAX_LENGTH,
  type AutoFixLinkKey,
  type CvPanelSection,
  type ScoreCategory,
  type WorkingCopyChange,
} from "../../lib/api/shared";
import { errorMessage, fillPlaceholders, getContent } from "../../lib/content";
import {
  autoFixCategory,
  autoFixOutcome,
  canSendLinks,
  autoFixPlan,
  changedLines,
  cvLinesById,
  dontKnowOffersMagicWrite,
  filledLinks,
  fixedByCategory,
  fixedInCode,
  freeTrial,
  problemText,
  questionPlaceholder,
  requestAutoFix,
  readyChange,
  respondAutoFix,
  undoChange,
  withApproved,
  withoutChange,
  type AutoFixButtonState,
  type AutoFixLine,
  type AutoFixPlan,
  type LinkAnswers,
  type LinkField,
  type FreeTrial,
  type ReadyChange,
} from "../../lib/scan/autofix";
import {
  addedBullets,
  magicWritePopupFor,
  startLine,
  withBullet,
  type AddedBullet,
  type MagicWriteStart,
} from "../../lib/scan/magic-write";
import type { Viewer } from "../../lib/scan/upload";
import {
  keywordKey,
  skillsAdditions,
  skillsLineNeedsRefresh,
  withSkillsAdd,
  type SkillsAdditions,
  withSkillsTextFrom,
  type MissingKeywordInfo,
} from "../../lib/scan/keywords";
import { getScanResult } from "../../lib/scan/result";
import { FieldIcon } from "../icons/FieldIcon";
import uploadStyles from "../scan/upload.module.css";
import styles from "./autofix.module.css";
import { GetProPopup } from "./GetPro";
import { MagicWriteLockedPopup, MagicWritePopup } from "./MagicWrite";
import { MissingKeywordPopup } from "./KeywordPopups";
import { cvLineId } from "./CvPage";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import { DONT_KNOW_NOTE_ID, FOCUSABLE, keepFocusInside, showNoteKeepingFocus } from "./popup-focus";
import { browserRevealDeps, revealBullet } from "./reveal-bullet";
import resultStyles from "./results.module.css";

// AutoFix on B3 and C1 (Build Plan Phase 4, PRD Section 13): the C3 to C6 popup, the Changes made
// popup and the pieces on the page. A line's text, a draft and a typed fact live in this page's
// memory only and go out in the AutoFix requests alone (PRD Section 19).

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
  /** Whether that note offers Magic Write: not after an ATS flag. */
  dontKnowMagicWrite: boolean;
  changesOpen: boolean;
  /** How many approved AutoFix changes fixed a flag in each category, for the issue counts. */
  fixed: ReadonlyMap<ScoreCategory, number>;
  /** How many approved changes the working copy has (AutoFix and Magic Write). */
  workingCopyCount: number;
  /** The PRO fair-use pause (D2): AutoFix and Magic Write entry points are off. */
  paused: boolean;
  /** The Magic Write bullets of the working copy, by the CV line they come after. */
  added: ReadonlyMap<string, AddedBullet[]>;
  magicWriteOpen: boolean;
  /** Opens the popup for a line; focus goes back to the opener when it closes. */
  start: (line: AutoFixLine, opener: HTMLElement) => void;
  dismissDontKnow: () => void;
  openChanges: (opener: HTMLElement) => void;
  /** Opens Magic Write: C8 on PRO, the C9 locked popup on Free (no request). */
  openMagicWrite: (start: MagicWriteStart, opener: HTMLElement) => void;
  /** "Magic Write (PRO) can help..." after "I don't know": Magic Write from that line. */
  magicWriteFromDontKnow: (opener: HTMLElement) => void;
  /**
   * B7 Get PRO (Free only), from a locked AutoFix button, "See PRO plans" or C9's "Unlock with
   * PRO". Focus goes back to the opener when it closes.
   */
  openGetPro: (opener: HTMLElement) => void;
  /** A PRO missing keyword (C2), whose popup leads to Magic Write. */
  openKeyword: (info: MissingKeywordInfo, opener: HTMLElement) => void;
  /** The words Add to Skills put in the working copy (C2 After Add to Skills). */
  additions?: SkillsAdditions;
  /**
   * A saved copy (F4 Historical Review): the page only shows. No AutoFix, Magic Write, Add to
   * Skills or Undo is offered, and none can start; Changes made lists the session's changes.
   */
  readOnly?: boolean;
};

/** The added keyword chip of a word, which takes focus once its missing chip has gone. */
function addedChip(key: string): HTMLElement | null {
  for (const chip of document.querySelectorAll<HTMLElement>("[data-added-keyword]")) {
    if (chip.dataset.addedKeyword === key) return chip;
  }
  return null;
}

/** The Magic Write popup that is open, if any. */
type MagicWriteOpen =
  | { kind: "write"; start: MagicWriteStart }
  | { kind: "locked" }
  | { kind: "keyword"; info: MissingKeywordInfo };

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
  paused = false,
  onPaused = () => undefined,
  onActionDone = () => undefined,
  readOnly = false,
}: {
  scanSessionId: string;
  viewer: Viewer | undefined;
  initialWorkingCopy: readonly WorkingCopyChange[];
  /** The result's autofix_trial_used. */
  trialUsed: boolean;
  cv: readonly CvPanelSection[];
  /**
   * The PRO fair-use pause (D2): AutoFix and Magic Write start nothing while it runs, and a
   * request refused for it closes its popup and starts it on the page. Approve, reject and Undo
   * are never paused.
   */
  paused?: boolean;
  onPaused?: (until: string) => void;
  /** After each AutoFix or Magic Write request, so the page reads the usage again. */
  onActionDone?: () => void;
  /** A saved copy (F4): nothing can be changed, so no action starts. */
  readOnly?: boolean;
}): { context: AutoFixContext; popups: ReactNode } {
  const plan = autoFixPlan(viewer);
  const [workingCopy, setWorkingCopy] = useState<WorkingCopyChange[]>([...initialWorkingCopy]);
  const [usedHere, setUsedHere] = useState(false);
  const [active, setActive] = useState<{ line: AutoFixLine; confirm: boolean } | undefined>(
    undefined,
  );
  // The line of the last "I don't know" (C5), for Magic Write from it.
  const [dontKnowLine, setDontKnowLine] = useState<AutoFixLine | undefined>(undefined);
  const [changesOpen, setChangesOpen] = useState(false);
  const [magicWrite, setMagicWrite] = useState<MagicWriteOpen | undefined>(undefined);
  // B7 Get PRO, with the button that opened it. It can open over C9, which stays open below.
  const [getProFrom, setGetProFrom] = useState<HTMLElement | undefined>(undefined);
  // Where focus goes back to once a popup closes: the button that opened it, or the line card.
  // Kept here, not read from the page's focus, because a click does not focus a button in every
  // browser.
  // addedKey: after Add to Skills the missing chip is gone, and focus goes to the added chip.
  const returnFocus = useRef<
    { opener: HTMLElement; lineId: string | undefined; addedKey?: string } | undefined
  >(undefined);
  // A Free draft shown in the open popup spends the try; the page shows that once it closes, as
  // the C4 frames keep "Try AutoFix free" behind the popup.
  const spentInPopup = useRef(false);
  // The Magic Write bullet just added, to bring into view in the CV panel once it is drawn.
  const revealNext = useRef<string | undefined>(undefined);
  // Set by "I don't know": the note above the lines is brought into view as focus comes back.
  const noteNext = useRef(false);
  const trial = freeTrial(workingCopy, usedHere, trialUsed);
  const changed = useMemo(() => changedLines(workingCopy), [workingCopy]);
  const added = useMemo(() => addedBullets(workingCopy), [workingCopy]);
  const fixed = useMemo(() => fixedByCategory(workingCopy), [workingCopy]);
  const lines = useMemo(() => cvLinesById(cv), [cv]);
  const additions = useMemo(() => skillsAdditions(workingCopy), [workingCopy]);

  useEffect(() => {
    if (active !== undefined || changesOpen || magicWrite !== undefined) return;
    const target = returnFocus.current;
    if (target === undefined) return;
    returnFocus.current = undefined;
    const opener = target.opener;
    const focusTarget =
      opener.isConnected && !opener.hasAttribute("disabled")
        ? opener
        : target.addedKey !== undefined
          ? addedChip(target.addedKey)
          : target.lineId !== undefined
            ? document.getElementById(lineCardId(target.lineId))
            : null;
    if (noteNext.current) {
      noteNext.current = false;
      showNoteKeepingFocus(
        document.getElementById(DONT_KNOW_NOTE_ID),
        focusTarget,
        window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      );
      return;
    }
    focusTarget?.focus();
  }, [active, changesOpen, magicWrite]);

  // After "Add to my CV": the new bullet into view in the CV panel. Runs after focus has gone
  // back to the opener above, and never moves it. AutoFix changes are not scrolled to.
  useEffect(() => {
    const id = revealNext.current;
    if (id === undefined) return undefined;
    revealNext.current = undefined;
    return revealBullet(document.getElementById(cvLineId(id)), browserRevealDeps());
  }, [workingCopy]);

  const openMagicWrite = (start: MagicWriteStart, opener: HTMLElement) => {
    if (paused || readOnly) return;
    const popup = magicWritePopupFor(plan, start);
    if (popup === undefined) return;
    returnFocus.current = { opener, lineId: undefined };
    setMagicWrite(popup);
  };

  const context: AutoFixContext = {
    plan,
    trial,
    changed,
    dontKnow: dontKnowLine !== undefined,
    dontKnowMagicWrite: dontKnowLine !== undefined && dontKnowOffersMagicWrite(dontKnowLine),
    changesOpen,
    workingCopyCount: workingCopy.length,
    fixed,
    added,
    magicWriteOpen: magicWrite !== undefined,
    paused,
    additions,
    readOnly,
    start: (line, opener) => {
      if (paused || readOnly) return;
      returnFocus.current = { opener, lineId: line.lineId };
      setDontKnowLine(undefined);
      // A Free user confirms the one try first (C3); PRO goes straight to the draft.
      setActive({ line, confirm: plan === "free" });
    },
    dismissDontKnow: () => setDontKnowLine(undefined),
    openChanges: (opener) => {
      returnFocus.current = { opener, lineId: undefined };
      setChangesOpen(true);
    },
    openMagicWrite,
    magicWriteFromDontKnow: (opener) => {
      if (dontKnowLine !== undefined && dontKnowOffersMagicWrite(dontKnowLine)) {
        // The line and the flag being fixed (4 Dec): a Job-specific line has no category.
        const { lineId, category } = dontKnowLine;
        openMagicWrite(
          category === undefined
            ? { entryPoint: "autofix_unknown", lineId }
            : { entryPoint: "autofix_unknown", lineId, category },
          opener,
        );
      }
    },
    openGetPro: (opener) => {
      if (plan !== "free" || readOnly) return;
      setGetProFrom(opener);
    },
    // The C2 popup only reads, and its Add to Skills is never paused; its Magic Write button is
    // the one the fair-use pause turns off (D2).
    openKeyword: (info, opener) => {
      if (plan !== "pro") return;
      if (readOnly) return;
      returnFocus.current = { opener, lineId: undefined };
      setMagicWrite({ kind: "keyword", info });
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
          onPaused={onPaused}
          onSettled={onActionDone}
          onDraftShown={() => {
            if (plan === "free") spentInPopup.current = true;
          }}
          onTrialUsed={() => setUsedHere(true)}
          onApproved={(change) =>
            // The category of the card it was approved from; a line to tailor has none.
            setWorkingCopy((current) => withApproved(current, change, active.line.category ?? null))
          }
          onDontKnow={() => {
            noteNext.current = true;
            setDontKnowLine(active.line);
          }}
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
          readOnly={readOnly}
          onUndone={(changeId) => {
            const undone = workingCopy.find((item) => item.change_id === changeId);
            setWorkingCopy((current) => withoutChange(current, changeId));
            // Another word added to the same skills line still carries the undone one: only the
            // server knows the line without it, so the result is read again (never guessed).
            if (undone === undefined || !skillsLineNeedsRefresh(workingCopy, undone)) return;
            void getScanResult(scanSessionId).then((answer) => {
              if (answer.kind !== "ok" || !("working_copy" in answer.data)) return;
              const fresh = answer.data.working_copy;
              setWorkingCopy((current) => withSkillsTextFrom(current, fresh, undone.line_id));
            });
          }}
          onClose={() => setChangesOpen(false)}
        />
      ) : null}
      {magicWrite?.kind === "write" ? (
        <MagicWritePopup
          scanSessionId={scanSessionId}
          start={magicWrite.start}
          onPaused={onPaused}
          onSettled={onActionDone}
          onApproved={(change) => {
            // A bullet that replaced its line is shown in that line's place, and the CV panel
            // brings that line into view. A new line's id is its change id until the next result.
            revealNext.current = change.replaced_line_id ?? change.change_id;
            const category = startLine(magicWrite.start)?.category ?? null;
            setWorkingCopy((current) => withBullet(current, change, category));
          }}
          onClose={() => setMagicWrite(undefined)}
        />
      ) : null}
      {magicWrite?.kind === "locked" ? (
        <MagicWriteLockedPopup onClose={() => setMagicWrite(undefined)} />
      ) : null}
      {magicWrite?.kind === "keyword" ? (
        <MissingKeywordPopup
          scanSessionId={scanSessionId}
          info={magicWrite.info}
          paused={paused}
          onMagicWrite={(place) =>
            // The keyword popup closes and the short form opens for the picked role or project
            // (C2 Missing, Magic Write form); focus goes back to the chip when it closes.
            setMagicWrite({
              kind: "write",
              start: { entryPoint: "missing_keyword", keyword: magicWrite.info.keyword, place },
            })
          }
          onAdded={(answer) => {
            // The skills line into view in the CV panel once it is drawn with its new text, as a
            // Magic Write bullet is. The word moves to the matched chips as added, and focus to
            // its chip; the score stays as it is until a re-score.
            const change = answer.change;
            if (change !== null) {
              revealNext.current = answer.line_id;
              const { group, keyword } = magicWrite.info;
              if (returnFocus.current !== undefined) {
                returnFocus.current = {
                  ...returnFocus.current,
                  addedKey: keywordKey(group, keyword),
                };
              }
            }
            setWorkingCopy((current) => withSkillsAdd(current, answer));
            setMagicWrite(undefined);
          }}
          onClose={() => setMagicWrite(undefined)}
        />
      ) : null}
      {/* Last, so it sits over C9 when opened from "Unlock with PRO". */}
      {getProFrom !== undefined ? (
        <GetProPopup
          onClose={() => {
            setGetProFrom(undefined);
            getProFrom.focus();
          }}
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
  | { kind: "draft"; change: ReadyChange; freeTriesLeft: number | null }
  | { kind: "question"; question: string; fields?: LinkField[] }
  /** `trySpent`: a Free draft with blanks, which the server counts as the try (see autoFixOutcome). */
  | { kind: "failed"; trySpent?: boolean }
  | { kind: "error"; message: string };

/** What a request answers with: nothing (a first ask), the C5 fact, or the link addresses. */
type Answer = { facts?: string[]; links?: LinkAnswers } | undefined;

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
  initialLinks,
  initialLinkError,
  onPaused,
  onSettled,
}: {
  scanSessionId: string;
  line: AutoFixLine;
  plan: AutoFixPlan;
  confirmFirst: boolean;
  onDraftShown: () => void;
  onTrialUsed: () => void;
  onApproved: (change: ReadyChange) => void;
  onDontKnow: () => void;
  onClose: () => void;
  /** Opens on a given step; for rendering each state on its own in tests. */
  initialStep?: AutoFixStep;
  /** The link boxes as typed, and a refused address; for rendering that state in tests. */
  initialLinks?: LinkAnswers;
  initialLinkError?: { field: AutoFixLinkKey | undefined; message: string };
  /** A request refused for the PRO fair-use pause (D2). */
  onPaused?: (until: string) => void;
  /** Each request has its answer: the page reads the usage again. */
  onSettled?: () => void;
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
  // The answer sent with the last request, so Try again and Try another version send it again.
  const lastAnswer = useRef<Answer>(undefined);
  // The link boxes (C5, link_without_address): what was typed, kept after a refused address, and
  // the server's message for the box it named.
  const [links, setLinks] = useState<LinkAnswers>(initialLinks ?? {});
  const [linkError, setLinkError] = useState<
    { field: AutoFixLinkKey | undefined; message: string } | undefined
  >(initialLinkError);
  const lastQuestion = useRef<Extract<AutoFixStep, { kind: "question" }> | undefined>(undefined);
  const started = useRef(false);

  async function ask(withAnswer: Answer) {
    lastAnswer.current = withAnswer;
    setStep({ kind: "loading" });
    setActionError(undefined);
    setLinkError(undefined);
    const outcome = autoFixOutcome(
      await requestAutoFix(scanSessionId, line.lineId, {
        ...withAnswer,
        category: autoFixCategory(plan, line),
      }),
    );
    // Every answer, refused or not, can change the fair-use count: the page reads it again.
    onSettled?.();
    if (!open.current) return;
    switch (outcome.kind) {
      case "draft":
        onDraftShown();
        setStep({ kind: "draft", change: outcome.change, freeTriesLeft: outcome.freeTriesLeft });
        return;
      case "question": {
        setAnswer("");
        setLinks({});
        const question: Extract<AutoFixStep, { kind: "question" }> =
          outcome.fields === undefined
            ? { kind: "question", question: outcome.question }
            : { kind: "question", question: outcome.question, fields: outcome.fields };
        lastQuestion.current = question;
        setStep(question);
        return;
      }
      case "paused":
        // The pause began while the popup was open: it closes, and the page shows the banner.
        onPaused?.(outcome.until);
        onClose();
        return;
      case "linkError":
        // Back to the boxes as typed, with the message under the box the server named.
        setLinkError({ field: outcome.field, message: outcome.message });
        setStep(lastQuestion.current ?? { kind: "error", message: outcome.message });
        return;
      case "failed":
        // A Free draft with blanks used the try on the server, so the page shows it as used.
        if (outcome.trySpent && plan === "free") onTrialUsed();
        setStep({ kind: "failed", trySpent: outcome.trySpent });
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
    if (decision === "approve") {
      // Approving a draft with an open blank is refused (draft_has_blanks), so an approved change
      // always has its text; this only guards the type.
      const approved = readyChange(result.data.change);
      if (approved === undefined) {
        setActionError(errorMessage("draft_has_blanks"));
        return;
      }
      onApproved(approved);
    }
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
                  onClick={() => void ask(lastAnswer.current)}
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
            {step.fields !== undefined ? (
              <LinkBoxes
                question={step.question}
                fields={step.fields}
                values={links}
                error={linkError}
                placeholder={text.question.placeholder.link}
                onChange={(key, value) => {
                  setLinks((current) => ({ ...current, [key]: value }));
                  if (linkError?.field === key) setLinkError(undefined);
                }}
                onSend={() => {
                  if (canSendLinks(links)) void ask({ links: filledLinks(links) });
                }}
              />
            ) : (
              <>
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
                    if (event.key === "Enter" && answer.trim() !== "")
                      void ask({ facts: [answer.trim()] });
                  }}
                  placeholder={text.question.placeholder[questionPlaceholder(line)]}
                  maxLength={AUTOFIX_FACT_MAX_LENGTH}
                  autoComplete="off"
                  aria-describedby="autofix-fact-helper"
                  data-autofocus
                />
                <p id="autofix-fact-helper" className={styles.helper}>
                  {text.question.helper}
                </p>
              </>
            )}
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() =>
                  void (step.fields === undefined
                    ? ask({ facts: [answer.trim()] })
                    : ask({ links: filledLinks(links) }))
                }
                disabled={step.fields === undefined ? answer.trim() === "" : !canSendLinks(links)}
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
              {plan === "free" && step.trySpent !== true
                ? `${text.failed.body} ${text.failed.freeTry}`
                : text.failed.body}
            </p>
            <p className={styles.originalLabel}>{text.failed.originalLine}</p>
            <p className={styles.originalText}>{line.text}</p>
            <div className={styles.buttons}>
              <button
                type="button"
                className={uploadStyles.primary}
                onClick={() => void ask(lastAnswer.current)}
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

/**
 * The address boxes of a link question (C5, link_without_address): one box per link word the
 * line names, each with the word as written as its label, in the same style as the one answer
 * box. A box may stay empty; the server's message for a refused address shows under that box,
 * and focus starts there, with what was typed kept.
 */
function LinkBoxes({
  question,
  fields,
  values,
  error,
  placeholder,
  onChange,
  onSend,
}: {
  question: string;
  fields: readonly LinkField[];
  values: LinkAnswers;
  error: { field: AutoFixLinkKey | undefined; message: string } | undefined;
  placeholder: string;
  onChange: (key: AutoFixLinkKey, value: string) => void;
  onSend: () => void;
}) {
  const text = getContent("app/autofix").question;
  const focusKey = error?.field ?? fields[0]?.key;
  return (
    <>
      <p id="autofix-link-question" className={styles.questionLabel}>
        {question}
      </p>
      {fields.map((field) => {
        const id = `autofix-link-${field.key}`;
        const invalid = error?.field === field.key;
        return (
          <div key={field.key}>
            <label className={styles.linkLabel} htmlFor={id}>
              {field.label}
            </label>
            <input
              id={id}
              className={styles.input}
              type="text"
              inputMode="url"
              value={values[field.key] ?? ""}
              onChange={(event) => onChange(field.key, event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") onSend();
              }}
              placeholder={placeholder}
              maxLength={AUTOFIX_LINK_MAX_LENGTH}
              autoComplete="off"
              spellCheck={false}
              aria-invalid={invalid ? true : undefined}
              aria-describedby={invalid ? `${id}-error autofix-fact-helper` : "autofix-fact-helper"}
              data-autofocus={field.key === focusKey ? true : undefined}
            />
            {invalid ? (
              <p
                id={`${id}-error`}
                className={`${uploadStyles.failed} ${styles.linkError}`}
                role="alert"
              >
                <FieldIcon name="alert" />
                {error.message}
              </p>
            ) : null}
          </div>
        );
      })}
      <p id="autofix-fact-helper" className={styles.helper}>
        {text.helper}
      </p>
      {/* A message for no box in particular (every box was empty). */}
      <ActionError
        message={error !== undefined && error.field === undefined ? error.message : undefined}
      />
    </>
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
 * B3 "Changes made": every approved change, oldest first, with Undo. An AutoFix change shows the
 * line's original text from the CV, which the working copy never changes; a Magic Write bullet is
 * new, so it shows only what was added, under the entry it went to. On a saved copy (F4) it only
 * lists the session's changes: no Undo.
 */
export function ChangesMadePopup({
  scanSessionId,
  changes,
  lines,
  readOnly = false,
  onUndone,
  onClose,
}: {
  scanSessionId: string;
  changes: readonly WorkingCopyChange[];
  lines: ReadonlyMap<string, AutoFixLine>;
  readOnly?: boolean;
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
        <p className={styles.intro}>{readOnly ? text.savedIntro : text.intro}</p>
        {changes.length === 0 ? (
          <p className={styles.intro}>{readOnly ? text.savedEmpty : text.empty}</p>
        ) : (
          <ul className={styles.changes}>
            {changes.map((change) => {
              // A bullet that replaced its line shows Before and After, as AutoFix does.
              const bullet = change.source === "magic_write" && change.placement !== null;
              const source =
                change.source === "magic_write"
                  ? text.sourceMagicWrite
                  : change.source === "skills_add"
                    ? text.sourceSkills
                    : text.source;
              const original = lines.get(
                bullet ? (change.placement?.after_line_id ?? "") : change.line_id,
              );
              const error = errors[change.change_id];
              return (
                <li key={change.change_id} className={styles.change}>
                  <span className={styles.quoteMeta}>
                    {fillPlaceholders(source, {
                      line: original?.meta ?? "",
                    })}
                  </span>
                  {!bullet && original !== undefined ? (
                    <>
                      <span className={styles.changeLabel}>{text.before}</span>
                      <span className={styles.changeText}>{original.text}</span>
                    </>
                  ) : null}
                  <span className={styles.changeLabel}>{bullet ? text.added : text.after}</span>
                  <span className={styles.changeText}>{change.text}</span>
                  {readOnly ? null : (
                    <>
                      <button
                        type="button"
                        className={`${styles.secondary} ${styles.undo}`}
                        onClick={() => void undo(change.change_id)}
                        disabled={undoing !== undefined}
                        aria-busy={undoing === change.change_id ? true : undefined}
                      >
                        <span>{text.undo}</span>
                      </button>
                      <ActionError
                        message={error === undefined || error === "" ? undefined : error}
                      />
                    </>
                  )}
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

/**
 * The rail card for a Free user's one try: "Try AutoFix free", or used (C3, C4 Applied), where
 * "See PRO plans" opens B7 Get PRO.
 */
export function TrialCard({
  trial,
  onSeePlans,
}: {
  trial: FreeTrial;
  onSeePlans: (opener: HTMLElement) => void;
}) {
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
      <button
        type="button"
        className={`${styles.secondary} ${styles.trialButton}`}
        aria-haspopup="dialog"
        onClick={(event) => onSeePlans(event.currentTarget)}
      >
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

/**
 * "No problem. Pick another flagged line." above the lines, after "I don't know" (C5), with
 * Magic Write from that line: C8 on PRO, the C9 locked popup on Free.
 */
export function DontKnowNote({ context }: { context: AutoFixContext }) {
  // The live region is always there, so screen readers hear the note when it appears in it.
  return <div role="status">{context.dontKnow ? <DontKnowBody context={context} /> : null}</div>;
}

function DontKnowBody({ context }: { context: AutoFixContext }) {
  const text = getContent("app/autofix").dontKnow;
  return (
    <div
      id={DONT_KNOW_NOTE_ID}
      className={`${styles.dontKnow} ${context.dontKnowMagicWrite ? "" : styles.dontKnowSingle}`}
    >
      <p className={styles.dontKnowTitle}>{text.title}</p>
      {/* After an ATS flag (an address, a date) no bullet can stand in, so no Magic Write. */}
      {context.dontKnowMagicWrite ? (
        <>
          <p className={styles.dontKnowBody}>{text.magicWrite}</p>
          <button
            type="button"
            className={`${styles.dontKnowLink} ${context.paused ? pauseStyles.pausedText : ""}`}
            aria-haspopup="dialog"
            aria-disabled={context.paused ? true : undefined}
            aria-describedby={context.paused ? PAUSE_REASON_ID : undefined}
            onClick={(event) => context.magicWriteFromDontKnow(event.currentTarget)}
          >
            {text.seeHow}
          </button>
        </>
      ) : null}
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
  onLocked,
  paused = false,
}: {
  line: AutoFixLine;
  reason: string;
  pressed: boolean;
  describedBy: string;
  onSelect: () => void;
  changedText: string | undefined;
  button: AutoFixButtonState;
  onAutoFix: (opener: HTMLElement) => void;
  /** Free after the try: the locked button opens B7 Get PRO. */
  onLocked?: (opener: HTMLElement) => void;
  /** The PRO fair-use pause (D2): the AutoFix button is off. */
  paused?: boolean;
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
          className={`${styles.secondary} ${styles.lineAction} ${paused ? pauseStyles.paused : ""}`}
          // While paused (D2) it starts nothing; the banner's line says why.
          aria-disabled={paused ? true : undefined}
          aria-describedby={paused ? PAUSE_REASON_ID : undefined}
          onClick={(event) => {
            if (!paused) onAutoFix(event.currentTarget);
          }}
          data-autofix={paused ? "paused" : "ready"}
        >
          <span>{text.autofix}</span>
        </button>
      ) : null}
      {withAction && button === "locked" ? (
        // Locked to PRO, as in C4 Applied: it opens B7 Get PRO.
        <button
          type="button"
          className={`${styles.secondary} ${styles.lineAction}`}
          aria-label={text.autofixLocked}
          aria-haspopup="dialog"
          data-autofix="locked"
          onClick={(event) => onLocked?.(event.currentTarget)}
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
