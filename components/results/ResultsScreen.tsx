"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type {
  PassedCheck,
  ScanResultResponse,
  ScanType,
  ScoreCategory,
} from "../../lib/api/shared";
import { LOGIN_PATH, problemMessage } from "../../lib/auth/forms";
import { PLANS_PATH } from "../../lib/billing";
import { endingBanner } from "../../lib/plan-banners";
import {
  fillPlaceholders,
  getContent,
  fileIssueLabel,
  passedCheckLabel,
  scoreCategoryLabel,
} from "../../lib/content";
import { autoFixButton, autoFixPlan, shownIssueCount } from "../../lib/scan/autofix";
import { downloadOn } from "../../lib/scan/download";
import { pauseShown } from "../../lib/scan/pause";
import type { AddedBullet } from "../../lib/scan/magic-write";
import {
  LINES_SHOWN_FIRST,
  categoryDetail,
  categoryRows,
  cvPanelNote,
  getScanResult,
  issuesLabel,
  lineMeta,
  noIssuesSummary,
  resultScanType,
  resultView,
  retryLineDetail,
  type CategoryRow,
  type ScoredJobResult,
} from "../../lib/scan/result";
import { knownScanType, rememberScanType } from "../../lib/scan/scan-type";
import { isTakingLonger } from "../../lib/scan/status";
import { readScanFileInfo, type ScanFileInfo } from "../../lib/scan/scan-file-info";
import { UPLOAD_PATH, fetchViewer, viewerFrom, type Viewer } from "../../lib/scan/upload";
import { AppTopBar } from "../app/AppTopBar";
import { ViewerTopBar } from "../app/ViewerTopBar";
import { PlanEndingBanner } from "../billing/PlanBanners";
import { FieldIcon } from "../icons/FieldIcon";
import { ProcessingMain } from "../scan/ScanProcessing";
import { SessionExpired } from "../scan/SessionExpired";
import scanStyles from "../scan/scan.module.css";
import uploadStyles from "../scan/upload.module.css";
import {
  ChangesMadeButton,
  DontKnowNote,
  LineCard,
  TrialCard,
  useAutoFix,
  type AutoFixContext,
} from "./AutoFix";
import { CvPage, cvLineId } from "./CvPage";
import { GoodNewsCard } from "./GoodNewsCard";
import { MagicWriteRow, WeakAreaCard } from "./MagicWrite";
import mwStyles from "./magic-write.module.css";
import { FairUseBanner, usePause } from "./FairUsePause";
import { usePageUsage } from "./usePageUsage";
import { JobResults } from "./JobResults";
import { ResultsTopBar } from "./ResultsTopBar";
import { ScoreRing } from "./ScoreRing";
import styles from "./results.module.css";

type View =
  | { kind: "preparing" }
  | { kind: "ready"; result: ScanResultResponse }
  | { kind: "jobReady"; result: ScoredJobResult }
  | { kind: "detailsFailed" }
  | { kind: "expired" };

/**
 * B3 Results for one scan, or C1 when the result is Job-specific (Build Plan Phases 2 and 3, PRD
 * Sections 12.1 and 12.2). The result is asked once, and again only while line detail runs, waiting the server's retry_after (never under 2 seconds,
 * paused while the tab is hidden). Until line detail is done the page keeps the processing
 * look, so the scores shown never change in front of the person.
 */
export function ResultsScreen({ scanSessionId }: { scanSessionId: string }) {
  const errors = getContent("shared/errors");
  const router = useRouter();
  const [view, setView] = useState<View>({ kind: "preparing" });
  const [scanType, setScanType] = useState<ScanType | undefined>(() =>
    knownScanType(scanSessionId),
  );
  const [takingLonger, setTakingLonger] = useState(false);
  const [file, setFile] = useState<ScanFileInfo | undefined>(undefined);
  const [round, setRound] = useState(0);
  const [retrying, setRetrying] = useState(false);
  const [retryError, setRetryError] = useState<string | undefined>(undefined);
  // The session, asked once for the page (AGENTS.md section 5): the top bar and AutoFix share it.
  const [viewer, setViewer] = useState<Viewer | undefined>(undefined);

  useEffect(() => {
    let current = true;
    void fetchViewer().then((result) => {
      if (current) setViewer(viewerFrom(result));
    });
    return () => {
      current = false;
    };
  }, []);

  // The PRO fair-use pause (D2, PRD FR-29): one usage state for the page, shared by the top bar,
  // the banner and the buttons, for PRO only (Free and guests are never paused and ask nothing).
  // It is asked on load, on focus or the tab coming back, and after each counted request, and a
  // refused request starts the pause by itself too.
  const pause = usePause();
  const { usage, afterAction } = usePageUsage({
    pro: autoFixPlan(viewer) === "pro",
    onPauseUntil: pause.pauseUntil,
  });
  const paused = pauseShown(autoFixPlan(viewer), pause.until);
  const pausedProps = { paused, onPaused: pause.pauseUntil, onActionDone: afterAction };
  const banner = (
    <>
      <ResultsPlanBanner viewer={viewer} now={new Date()} />
      {paused && pause.until !== undefined ? <FairUseBanner until={pause.until} /> : null}
    </>
  );

  useEffect(() => {
    const startedAt = Date.now();
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let paused = false;
    let nextDelay = 0;
    let fileRead = false;

    const schedule = (delayMs: number) => {
      nextDelay = delayMs;
      if (document.hidden) {
        paused = true;
        return;
      }
      timer = setTimeout(() => void check(), delayMs);
    };

    const check = async () => {
      timer = undefined;
      const answer = await getScanResult(scanSessionId);
      if (stopped) return;
      if (!fileRead) {
        fileRead = true;
        const kept = readScanFileInfo(scanSessionId);
        if (kept !== undefined) setFile(kept);
      }
      setTakingLonger(isTakingLonger((Date.now() - startedAt) / 1000));
      if (answer.kind === "ok") {
        const type = resultScanType(answer.data);
        rememberScanType(scanSessionId, type);
        setScanType(type);
      }
      const next = resultView(answer, scanSessionId);
      switch (next.kind) {
        case "ready":
          setView({ kind: "ready", result: next.result });
          return;
        case "jobReady":
          setView({ kind: "jobReady", result: next.result });
          return;
        case "preparing":
          setView({ kind: "preparing" });
          schedule(next.delayMs);
          return;
        case "retryLater":
          schedule(next.delayMs);
          return;
        case "detailsFailed":
          setView({ kind: "detailsFailed" });
          return;
        case "notScored":
          router.replace(next.path);
          return;
        case "expired":
          setView({ kind: "expired" });
          return;
        case "signedOut":
          window.location.assign(LOGIN_PATH);
          return;
      }
    };

    const onVisibility = () => {
      if (!document.hidden && paused) {
        paused = false;
        timer = setTimeout(() => void check(), nextDelay);
      }
    };

    document.addEventListener("visibilitychange", onVisibility);
    void check();
    return () => {
      stopped = true;
      if (timer !== undefined) clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [scanSessionId, round, router]);

  async function tryAgain() {
    if (retrying) return;
    setRetrying(true);
    setRetryError(undefined);
    const answer = await retryLineDetail(scanSessionId);
    setRetrying(false);
    if (answer.kind === "ok") {
      setView({ kind: "preparing" });
      setRound((value) => value + 1);
      return;
    }
    setRetryError(answer.kind === "network" ? errors.network : problemMessage(answer.code));
  }

  if (view.kind === "expired") {
    return (
      <div className={scanStyles.page}>
        <AppTopBar viewer={undefined} variant="plain" />
        <SessionExpired />
      </div>
    );
  }

  if (view.kind === "preparing") {
    return (
      <div className={scanStyles.page}>
        <ViewerTopBar variant="plain" />
        <ProcessingMain status="done" scanType={scanType} file={file} takingLonger={takingLonger} />
      </div>
    );
  }

  if (view.kind === "detailsFailed") {
    return (
      <div className={styles.page}>
        <ViewerTopBar />
        <DetailsFailed onTryAgain={() => void tryAgain()} retrying={retrying} error={retryError} />
      </div>
    );
  }

  return (
    <div className={styles.page}>
      {/* The switch and Re-score, drawn by each page, which knows the working copy (B6 "Or
          re-score my working copy"), with the score as this page shows it for the chip. */}
      {view.kind === "jobReady" ? (
        <ReadyJobResults
          scanSessionId={scanSessionId}
          result={view.result}
          viewer={viewer}
          {...pausedProps}
          topBar={(workingCopyAvailable) => (
            <ResultsTopBar
              scanSessionId={scanSessionId}
              scanType="smart_target"
              viewer={viewer}
              score={fillPlaceholders(getContent("app/job-results").rail.percent, {
                score: view.result.relevancy_score,
              })}
              workingCopyAvailable={workingCopyAvailable}
              usage={usage}
              {...pausedProps}
            />
          )}
          banner={banner}
        />
      ) : (
        <ReadyResults
          scanSessionId={scanSessionId}
          result={view.result}
          viewer={viewer}
          {...pausedProps}
          topBar={(workingCopyAvailable) => (
            <ResultsTopBar
              scanSessionId={scanSessionId}
              scanType="general"
              viewer={viewer}
              score={String(view.result.overall_score ?? 0)}
              workingCopyAvailable={workingCopyAvailable}
              usage={usage}
              {...pausedProps}
            />
          )}
          banner={banner}
        />
      )}
    </div>
  );
}

/**
 * E8 under the result screens' top bar, from the session the page already has (billing notes E8):
 * a Day Pass in its last hour, or the 24-hour grace, with Renew to the plan picker (E1). Saved
 * results locked needs GET /api/history, which these pages do not ask, so it is left to History
 * and F4, which show their own "Your PRO has ended".
 */
export function ResultsPlanBanner({ viewer, now }: { viewer: Viewer | undefined; now: Date }) {
  const ending = viewer?.kind === "signedIn" ? endingBanner(viewer.user, now, false) : undefined;
  if (ending === undefined) return null;
  return <PlanEndingBanner banner={ending} renewHref={PLANS_PATH} />;
}

/**
 * The rows with their issue counts as shown: each category less the approved AutoFix changes that
 * fixed one of its flags (from the working copy, so after a reload too, and back after an Undo),
 * never below the lines it still has flagged. Scores never change; only a new scan scores again.
 */
export function shownRows(
  rows: CategoryRow[],
  result: ScanResultResponse,
  autofix: AutoFixContext | undefined,
): CategoryRow[] {
  if (autofix === undefined) return rows;
  return rows.map((row) => {
    const fixed = autofix.fixed.get(row.category) ?? 0;
    if (fixed === 0) return row;
    const stillFlagged = categoryDetail(result, row.category).lines.filter(
      (line) => !autofix.changed.has(line.line_id),
    ).length;
    return { ...row, flaggedCount: shownIssueCount(row.flaggedCount, fixed, stillFlagged) };
  });
}

/**
 * "Or re-score my working copy" is offered on PRO only, and only with at least one approved change
 * (PRD FR-39). Free never sees it, so the server's pro_required never reaches a Free user here.
 */
export function workingCopyOffered(context: AutoFixContext): boolean {
  return context.plan === "pro" && context.workingCopyCount > 0;
}

/**
 * B3 with AutoFix: the working copy and the Free try start from the result's own. readOnly draws
 * a saved copy (F4): the same page with every action off and Changes made without Undo.
 */
export function ReadyResults({
  scanSessionId,
  result,
  viewer,
  topBar,
  banner,
  readOnly = false,
  paused = false,
  onPaused = () => undefined,
  onActionDone = () => undefined,
}: {
  scanSessionId: string;
  result: ScanResultResponse;
  viewer: Viewer | undefined;
  /** Draws the top bar, told whether to offer the working copy re-score. */
  topBar?: (workingCopyAvailable: boolean) => ReactNode;
  /** The D2 pause banner, under the top bar while paused. */
  banner?: ReactNode;
  /** The fair-use pause: counted actions off, and a refused request starts it. */
  paused?: boolean;
  onPaused?: (until: string) => void;
  /** After each AutoFix or Magic Write request, so the usage (and a pause) is read again. */
  onActionDone?: () => void;
  /** A saved copy (F4): nothing on the page can change it. */
  readOnly?: boolean;
}) {
  const { context, popups } = useAutoFix({
    scanSessionId,
    viewer,
    initialWorkingCopy: result.working_copy,
    trialUsed: result.autofix_trial_used,
    cv: result.cv,
    paused,
    onPaused,
    onActionDone,
    readOnly,
  });
  return (
    <>
      {topBar?.(workingCopyOffered(context))}
      {banner}
      <Results result={result} autofix={context} />
      {popups}
    </>
  );
}

/**
 * C1 with AutoFix: the working copy and the Free try start from the result's own, as on B3, so
 * approved changes show on the cards, in the CV panel and in Changes made after a reload.
 * readOnly draws a saved copy (F4), with the job description saved with it.
 */
export function ReadyJobResults({
  scanSessionId,
  result,
  viewer,
  topBar,
  banner,
  readOnly = false,
  jobDescription,
  paused = false,
  onPaused = () => undefined,
  onActionDone = () => undefined,
}: {
  scanSessionId: string;
  result: ScoredJobResult;
  viewer: Viewer | undefined;
  /** Draws the top bar, told whether to offer the working copy re-score. */
  topBar?: (workingCopyAvailable: boolean) => ReactNode;
  /** The D2 pause banner, under the top bar while paused. */
  banner?: ReactNode;
  /** The fair-use pause: counted actions off, and a refused request starts it. */
  paused?: boolean;
  onPaused?: (until: string) => void;
  /** After each AutoFix or Magic Write request, so the usage (and a pause) is read again. */
  onActionDone?: () => void;
  /** A saved copy (F4): nothing on the page can change it. */
  readOnly?: boolean;
  /** The job description saved with the scan (F4), in place of the result's own. */
  jobDescription?: string | null;
}) {
  const { context, popups } = useAutoFix({
    scanSessionId,
    viewer,
    initialWorkingCopy: result.working_copy,
    trialUsed: result.autofix_trial_used,
    cv: result.cv,
    paused,
    onPaused,
    onActionDone,
    readOnly,
  });
  return (
    <>
      {topBar?.(workingCopyOffered(context))}
      {banner}
      <JobResults result={result} autofix={context} jobDescription={jobDescription} />
      {popups}
    </>
  );
}

/**
 * "Details failed": line detail failed after its retry. No score shows yet, because the scores
 * are recomputed when line detail ends (PRD 12.1); Try again runs only the failed categories.
 */
function DetailsFailed({
  onTryAgain,
  retrying,
  error,
}: {
  onTryAgain: () => void;
  retrying: boolean;
  error: string | undefined;
}) {
  const text = getContent("app/results").middleDetail.detailsFailed;
  return (
    <main className={styles.failedMain}>
      <span className={styles.errorIcon}>
        <FieldIcon name="alert" />
      </span>
      <h1 className={styles.errorHeading}>{text.heading}</h1>
      <p className={styles.detailBody}>{text.body}</p>
      <div className={styles.actions}>
        <button
          type="button"
          className={styles.primary}
          onClick={onTryAgain}
          disabled={retrying}
          aria-busy={retrying ? true : undefined}
        >
          {retrying ? text.tryAgain.loading : text.tryAgain.default}
        </button>
        <Link className={styles.textLink} href={UPLOAD_PATH}>
          {text.uploadAnother}
        </Link>
      </div>
      <p className={styles.formError} role="alert">
        {error ?? ""}
      </p>
    </main>
  );
}

/**
 * The rail and the selected category, once line detail is done. Free opens one category, PRO all
 * four (the server decides, PRD Section 12.1). Without AutoFix (a guest, or before the session is
 * known) the cards have no AutoFix button.
 */
export function Results({
  result,
  autofix,
}: {
  result: ScanResultResponse;
  autofix?: AutoFixContext;
}) {
  const rows = shownRows(categoryRows(result), result, autofix);
  const opened = result.line_detail.category ?? rows[0]?.category;
  const [selected, setSelected] = useState<ScoreCategory | undefined>(opened);
  const current = rows.find((row) => row.category === selected) ?? rows[0];
  // The flagged line picked from a card, highlighted and scrolled to in the CV panel.
  const [activeLine, setActiveLine] = useState<string | undefined>(undefined);

  // Scrolls the CV panel to the picked line (instant with reduced motion).
  useEffect(() => {
    if (activeLine === undefined) return;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document
      .getElementById(cvLineId(activeLine))
      ?.scrollIntoView({ block: "center", behavior: reduced ? "auto" : "smooth" });
  }, [activeLine]);

  return (
    <div className={styles.layout}>
      {/* The rail and the middle panel scroll together; the CV panel scrolls on its own. */}
      <div className={styles.mainColumns}>
        <Rail
          overallScore={result.overall_score ?? 0}
          rows={rows}
          selected={current?.category}
          onSelect={(category) => {
            setSelected(category);
            setActiveLine(undefined);
          }}
          autofix={autofix}
        />
        {current !== undefined ? (
          <CategoryDetail
            key={current.category}
            row={current}
            result={result}
            activeLine={activeLine}
            onLineSelect={setActiveLine}
            autofix={autofix}
          />
        ) : null}
      </div>
      {current !== undefined ? (
        <CvPanel
          result={result}
          row={current}
          activeLine={activeLine}
          changed={autofix?.changed}
          added={autofix?.added}
        />
      ) : null}
    </div>
  );
}

function Rail({
  overallScore,
  rows,
  selected,
  onSelect,
  autofix,
}: {
  overallScore: number;
  rows: CategoryRow[];
  selected: ScoreCategory | undefined;
  onSelect: (category: ScoreCategory) => void;
  autofix: AutoFixContext | undefined;
}) {
  const text = getContent("app/results").leftRail;
  return (
    <aside className={styles.rail}>
      <div className={styles.overall}>
        <ScoreRing
          score={overallScore}
          shown={String(overallScore)}
          label={fillPlaceholders(text.scoreOutOf, { score: overallScore })}
        />
        <p className={styles.overallLabel}>{text.overallScore}</p>
      </div>
      <ul className={styles.categories} aria-label={text.categoriesLabel}>
        {rows.map((row) => (
          <li key={row.category}>
            <button
              type="button"
              className={styles.categoryCard}
              aria-current={row.category === selected ? "true" : undefined}
              onClick={() => onSelect(row.category)}
            >
              <span className={styles.categoryName}>{scoreCategoryLabel(row.category)}</span>
              <span className={styles.categoryMeta}>
                {/* "100 · 0 issues" for a category with none, as its header says (F9). */}
                <span>
                  {row.score} · {issuesLabel(row.flaggedCount)}
                </span>
                {row.state === "locked" ? (
                  <span className={styles.proTag}>
                    <FieldIcon name="lock" />
                    <span aria-hidden="true">{text.pro}</span>
                    <span className={scanStyles.visuallyHidden}>{text.proLabel}</span>
                  </span>
                ) : null}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {/* Free: the one AutoFix try (C3, C4 Applied). PRO: Changes made. Magic Write comes with
          its feature. */}
      {autofix?.plan === "free" && autofix.readOnly !== true ? (
        <TrialCard trial={autofix.trial} onSeePlans={autofix.openGetPro} />
      ) : null}
      {/* A saved copy (F4): Changes made alone, read only. */}
      {autofix?.readOnly === true ? (
        <div className={mwStyles.railRows}>
          <ChangesMadeButton context={autofix} />
        </div>
      ) : null}
      {/* Magic Write: C8 on PRO, the locked C9 on Free. Changes made is PRO only, as designed. */}
      {autofix !== undefined && autofix.plan !== "none" && autofix.readOnly !== true ? (
        <div className={mwStyles.railRows}>
          <MagicWriteRow
            plan={autofix.plan}
            open={autofix.magicWriteOpen}
            chevron
            paused={autofix.paused}
            onOpen={(opener) => autofix.openMagicWrite({ entryPoint: "rail" }, opener)}
          />
          {autofix.plan === "pro" ? <ChangesMadeButton context={autofix} /> : null}
        </div>
      ) : null}
    </aside>
  );
}

/**
 * "Unlock with PRO" under a locked category's cards (B3 Free, Locked category): opens B7 Get PRO.
 * Free only; PRO and saved copies from History never see it. No price here: prices come from the
 * plans endpoint with billing (Build Plan Phase 7), never typed in.
 */
export function UnlockCategory({ autofix }: { autofix: AutoFixContext | undefined }) {
  if (autofix?.plan !== "free" || autofix.readOnly === true) return null;
  return (
    <button
      type="button"
      className={`${uploadStyles.primary} ${styles.unlockPro}`}
      aria-haspopup="dialog"
      data-unlock="category"
      onClick={(event) => autofix.openGetPro(event.currentTarget)}
    >
      {getContent("app/results").middleDetail.locked.unlock}
    </button>
  );
}

export function CategoryDetail({
  row,
  result,
  activeLine,
  onLineSelect,
  autofix,
}: {
  row: CategoryRow;
  result: ScanResultResponse;
  activeLine: string | undefined;
  onLineSelect: (lineId: string) => void;
  autofix: AutoFixContext | undefined;
}) {
  const text = getContent("app/results").middleDetail;
  const [showAll, setShowAll] = useState(false);
  const detail = categoryDetail(result, row.category);
  const lines = row.state === "open" ? detail.lines : [];
  const shown = showAll ? lines : lines.slice(0, LINES_SHOWN_FIRST);
  const hidden = lines.length - shown.length;
  // A saved copy (F4) shows each flagged line's message with no button at all.
  const button =
    autofix === undefined || autofix.readOnly === true
      ? "none"
      : autoFixButton(autofix.plan, autofix.trial);
  // ATS issues in the file itself, only on ATS & Formatting. They never change a count here: the
  // server's flagged_count is shown as it is, and thin_cv is not in it.
  const fileIssues = row.category === "ats_formatting" ? detail.fileIssues : [];
  // The same card as a flagged line, with the issue's label and the server's reason. Not a
  // button, as there is no CV line to highlight.
  // The weak-area card starts from one of the lines with no numbers that has no change yet: the
  // one selected, else the first (4 Dec). With none left it starts from no line.
  const weakLines = lines.filter(
    (line) => line.issue === "no_numbers" && autofix?.changed.has(line.line_id) !== true,
  );
  const weakLine = weakLines.find((line) => line.line_id === activeLine) ?? weakLines[0];
  // Tables also points to Download CV's clean version, only where Download CV is on (B8).
  const canDownload = autofix !== undefined && downloadOn(autofix.plan, autofix.readOnly === true);
  const fileIssueCards = fileIssues.map((item) => (
    <li key={item.issue} className={styles.lineCard}>
      <span className={styles.lineSection}>{fileIssueLabel(item.issue)}</span>
      <span className={styles.lineReason}>{item.reason}</span>
      {item.issue === "tables" && canDownload ? (
        <span className={styles.lineReason}>{text.tablesDownload}</span>
      ) : null}
    </li>
  ));

  return (
    <section className={styles.detail} aria-labelledby="category-heading">
      <h1 id="category-heading" className={styles.detailHeading}>
        {scoreCategoryLabel(row.category)}
      </h1>
      <p className={styles.detailSummary}>
        {fillPlaceholders(text.summary, { score: row.score })} · {issuesLabel(row.flaggedCount)}
      </p>

      {/* The category's one-sentence summary, from line detail, when the server kept one. */}
      {row.state === "open" && detail.summary !== null ? (
        <p className={styles.detailBody}>{detail.summary}</p>
      ) : null}
      {/* No issues (F9): the category stays open with a positive line, the server's if it kept
          one, else the content file's for that category. */}
      {row.state === "noIssues" ? (
        <p className={styles.detailBody}>{noIssuesSummary(row.category, detail.summary)}</p>
      ) : null}

      {/* B3 PRO weak area: the category's flagged lines include lines with no numbers. */}
      {autofix?.plan === "pro" &&
      autofix.readOnly !== true &&
      row.state === "open" &&
      detail.lines.some((line) => line.issue === "no_numbers") ? (
        <WeakAreaCard
          onWrite={(opener) =>
            autofix.openMagicWrite(
              weakLine === undefined
                ? { entryPoint: "weak_area" }
                : { entryPoint: "weak_area", lineId: weakLine.line_id, category: row.category },
              opener,
            )
          }
          paused={autofix.paused}
        />
      ) : null}

      {/* F9 Category no issues: the green check card in place of the flagged lines, then the
          passed checks. No counted issue, but the file can still carry a message (thin_cv): its
          card shows in place of the good news. */}
      {row.state === "noIssues" && fileIssues.length === 0 ? (
        <GoodNewsCard
          title={text.noIssues.title}
          body={text.noIssues.body}
          tone="green"
          className={styles.goodNewsAfterText}
        />
      ) : null}
      {row.state === "noIssues" && fileIssues.length > 0 ? (
        <ul className={styles.lines}>{fileIssueCards}</ul>
      ) : null}
      {row.state === "noIssues" ? <PassedChecks checks={result.passed_checks} /> : null}

      {row.state === "locked" ? (
        <>
          <p className={styles.detailBody}>
            {fillPlaceholders(
              row.flaggedCount === 1 ? text.locked.body.one : text.locked.body.other,
              {
                count: row.flaggedCount,
              },
            )}
          </p>
          <h2 className={styles.sectionTitle}>
            {text.flaggedLines}
            <span className={styles.proTag}>
              <FieldIcon name="lock" />
              {getContent("app/results").leftRail.pro}
            </span>
          </h2>
          <ul className={styles.lines} aria-hidden="true">
            {Array.from({ length: Math.min(row.flaggedCount, LINES_SHOWN_FIRST) }, (_, index) => (
              <li key={index} className={styles.lockedCard}>
                <span className={styles.lockedBar} />
                <span className={styles.lockedBar} />
                <span className={styles.lockedBar} />
                <span className={styles.lockedIcon}>
                  <FieldIcon name="lock" />
                </span>
              </li>
            ))}
          </ul>
          <UnlockCategory autofix={autofix} />
        </>
      ) : null}

      {row.state === "open" ? (
        <>
          <h2 className={styles.sectionTitle}>{text.flaggedLines}</h2>
          {autofix !== undefined && autofix.readOnly !== true ? (
            <DontKnowNote context={autofix} />
          ) : null}
          <ul className={styles.lines}>
            {shown.map((line) => {
              const card = {
                lineId: line.line_id,
                meta: lineMeta(line),
                text: line.text,
                issue: line.issue,
                category: row.category,
              };
              return (
                // The whole card picks the line: the CV panel scrolls to it and highlights it.
                <LineCard
                  key={line.line_id}
                  line={card}
                  reason={line.reason}
                  pressed={activeLine === line.line_id}
                  describedBy="show-on-cv"
                  onSelect={() => onLineSelect(line.line_id)}
                  changedText={autofix?.changed.get(line.line_id)}
                  button={button}
                  onAutoFix={(opener) => autofix?.start(card, opener)}
                  onLocked={(opener) => autofix?.openGetPro(opener)}
                  paused={autofix?.paused}
                />
              );
            })}
            {fileIssueCards}
          </ul>
          <span id="show-on-cv" className={scanStyles.visuallyHidden}>
            {text.showOnCv}
          </span>
          {hidden > 0 ? (
            <button type="button" className={styles.showMore} onClick={() => setShowAll(true)}>
              {fillPlaceholders(text.showMore, { count: hidden })}
            </button>
          ) : null}
          <PassedChecks checks={result.passed_checks} />
        </>
      ) : null}
    </section>
  );
}

/** "Passed checks": the checks the server verified in code, hidden when there are none. */
export function PassedChecks({ checks }: { checks: readonly PassedCheck[] }) {
  if (checks.length === 0) return null;
  const text = getContent("app/results").middleDetail.passedChecks;
  return (
    <>
      <h2 className={styles.sectionTitle}>{text.heading}</h2>
      <ul className={styles.passedChecks}>
        {checks.map((check) => (
          <li key={check} className={styles.passedCheck}>
            {/* Green means passed; the words say it too (design-system-rules section 2). */}
            <span className={styles.passedIcon}>
              <FieldIcon name="check" />
            </span>
            {passedCheckLabel(check)}
          </li>
        ))}
      </ul>
    </>
  );
}

/**
 * The CV panel: the whole CV from result.cv, section by section. Only when an open category is
 * selected are its flagged lines highlighted; a locked or clean category marks nothing (the
 * server never sends a locked category's lines either). An approved change shows in place of
 * its line (C4 Applied).
 */
export function CvPanel({
  result,
  row,
  activeLine,
  changed,
  added,
}: {
  result: ScanResultResponse;
  row: CategoryRow;
  activeLine: string | undefined;
  changed?: ReadonlyMap<string, string>;
  added?: ReadonlyMap<string, AddedBullet[]>;
}) {
  const text = getContent("app/results").cvPanel;
  if (result.cv.length === 0) return null;
  const note = cvPanelNote(row.state, scoreCategoryLabel(row.category));
  const highlight = row.state === "open" ? "flagged" : "none";
  const flaggedIds = new Set(
    categoryDetail(result, row.category).lines.map((line) => line.line_id),
  );
  return (
    <section className={styles.cvPanel} aria-label={text.label}>
      <p className={styles.cvAts}>{text.atsReads}</p>
      {note !== undefined ? (
        <p className={styles.cvNote} data-kind={note.kind}>
          <FieldIcon name={note.kind === "flagged" ? "flag" : "lock"} />
          {note.text}
        </p>
      ) : null}
      <CvPage
        cv={result.cv}
        highlight={highlight}
        activeLine={activeLine}
        flaggedIds={flaggedIds}
        changed={changed}
        added={added}
      />
    </section>
  );
}
