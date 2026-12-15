"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { HistoricalReviewResponse } from "../../lib/api/shared";
import { LOGIN_PATH } from "../../lib/auth/forms";
import { PLANS_PATH } from "../../lib/billing";
import { errorMessage, getContent } from "../../lib/content";
import { DASHBOARD_PATH } from "../../lib/dashboard";
import { resultsFeedbackPage } from "../../lib/feedback";
import {
  archiveLine,
  archiveTitle,
  endedFrom,
  fetchHistoricalReview,
  reviewLoad,
  type Refusal,
  type ReviewView,
  type SavedResult,
} from "../../lib/historical-review";
import { HISTORY_PATH, endedLine, fetchHistory } from "../../lib/history";
import { autoFixPlan } from "../../lib/scan/autofix";
import { UPLOAD_PATH, fetchViewer, type Viewer } from "../../lib/scan/upload";
import { AppTopBar } from "../app/AppTopBar";
import dashStyles from "../dashboard/dashboard.module.css";
import { FieldIcon } from "../icons/FieldIcon";
import { useCvDownload } from "../results/Download";
import { FeedbackPopup } from "../results/FeedbackPopup";
import { MoreMenu } from "../results/MoreMenu";
import rescoreStyles from "../results/rescore.module.css";
import resultStyles from "../results/results.module.css";
import { ReadyJobResults, ReadyResults } from "../results/ResultsScreen";
import scanStyles from "../scan/scan.module.css";
import styles from "./historical-review.module.css";

/** A refusal as shown: an ended plan carries the date the saved scans are deleted. */
type Refused = { reason: Refusal; ended: { savedUntil: string | null } | undefined };

/**
 * F4 Historical Review (Build Plan Phase 5, PRD Section 15, FR-19): one past scan as a saved copy,
 * for an active PRO plan. GET /api/auth/me and GET /api/history/:id side by side on load, then the
 * live results page drawn read only: no AutoFix, Magic Write, Re-score, Undo or Add to Skills,
 * and nothing on the page calls anything that uses AI. The server decides who may see it.
 */
export function HistoricalReviewScreen({ scanSessionId }: { scanSessionId: string }) {
  const [view, setView] = useState<ReviewView>({ kind: "loading" });
  const [ended, setEnded] = useState<Refused["ended"]>(undefined);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void Promise.all([fetchViewer(), fetchHistoricalReview(scanSessionId)]).then(
      async ([me, review]) => {
        if (!current) return;
        const next = reviewLoad(me, review);
        if (next.kind === "signedOut") {
          window.location.assign(LOGIN_PATH);
          return;
        }
        // Free and an ended plan get the same 403: only History knows the plan has ended. Asked
        // only after a refusal, so an open saved copy costs no extra request.
        if (next.kind === "refused" && next.reason === "pro_required") {
          const history = await fetchHistory();
          if (!current) return;
          setEnded(endedFrom(history));
        }
        setView(next);
      },
    );
    return () => {
      current = false;
    };
  }, [scanSessionId, attempt]);

  const user = view.kind === "ready" || view.kind === "refused" ? view.user : undefined;
  const viewer: Viewer | undefined = user === undefined ? undefined : { kind: "signedIn", user };

  return (
    <div className={resultStyles.page}>
      <SavedScanTopBar
        viewer={viewer}
        scanType={view.kind === "ready" ? view.review.scan_type : "general"}
        scanSessionId={scanSessionId}
        loaded={view.kind === "ready"}
      />
      {view.kind === "loading" || view.kind === "signedOut" ? <Loading /> : null}
      {view.kind === "failed" ? (
        <LoadFailed
          onRetry={() => {
            setView({ kind: "loading" });
            setAttempt((count) => count + 1);
          }}
        />
      ) : null}
      {view.kind === "refused" ? <RefusedView refused={{ reason: view.reason, ended }} /> : null}
      {view.kind === "ready" ? (
        <SavedScan review={view.review} saved={view.saved} viewer={viewer} />
      ) : null}
    </div>
  );
}

/**
 * The results top bar for a saved copy: "Back to Dashboard" in place of the General and
 * Job-specific switch, no Re-score, and the PRO chip and the More menu as on the live page. The
 * menu has Download CV and Feedback, with no Dashboard row (F4 dev notes); Download CV gives the
 * working copy as it was at the end of that session, PRO only, once the saved copy has loaded.
 */
export function SavedScanTopBar({
  viewer,
  scanType,
  scanSessionId,
  loaded = false,
}: {
  viewer: Viewer | undefined;
  scanType: HistoricalReviewResponse["scan_type"];
  scanSessionId: string;
  /** The saved copy is on the page, so there is a scan to download. */
  loaded?: boolean;
}) {
  const text = getContent("app/historical-review").topBar;
  const pro = autoFixPlan(viewer) === "pro";
  const moreButton = useRef<HTMLButtonElement | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const download = useCvDownload(scanSessionId, moreButton);
  return (
    <>
      <AppTopBar
        viewer={viewer}
        afterLogo={
          <Link className={styles.back} href={DASHBOARD_PATH}>
            <FieldIcon name="chevronLeft" />
            {text.backToDashboard}
          </Link>
        }
        beforeAccount={
          viewer?.kind === "signedIn" ? (
            <>
              {pro ? (
                <span className={rescoreStyles.proChip}>
                  {getContent("app/rescore").topBar.pro}
                </span>
              ) : null}
              <MoreMenu
                button={moreButton}
                onFeedback={() => setFeedbackOpen(true)}
                onDownload={pro && loaded ? download.start : undefined}
                showDashboard={false}
              />
            </>
          ) : null
        }
        proTag={pro}
      />
      {download.popup}
      {feedbackOpen && viewer?.kind === "signedIn" ? (
        <FeedbackPopup
          email={viewer.user.email}
          page={resultsFeedbackPage(scanType)}
          onClose={() => {
            setFeedbackOpen(false);
            moreButton.current?.focus();
          }}
        />
      ) : null}
    </>
  );
}

/** The archive strip and the saved result, drawn by the live results page with nothing to act on. */
export function SavedScan({
  review,
  saved,
  viewer,
}: {
  review: HistoricalReviewResponse;
  saved: SavedResult;
  viewer: Viewer | undefined;
}) {
  return (
    <>
      <ArchiveStrip title={archiveTitle(review)} line={archiveLine(review, saved)} />
      {saved.kind === "job" ? (
        <ReadyJobResults
          scanSessionId={review.scan_session_id}
          result={saved.result}
          viewer={viewer}
          readOnly
          jobDescription={review.job_description}
        />
      ) : (
        <ReadyResults
          scanSessionId={review.scan_session_id}
          result={saved.result}
          viewer={viewer}
          readOnly
        />
      )}
    </>
  );
}

/**
 * Under the top bar: the clock, "Scan from 12 Nov 2026", the line saying what it was and that it
 * cannot be changed, and Scan again (to the upload screen). With no title it keeps its size only,
 * for the loading page, so nothing moves when the scan arrives.
 */
export function ArchiveStrip({ title, line }: { title?: string; line?: string }) {
  const text = getContent("app/historical-review").archive;
  const placeholder = title === undefined;
  return (
    <section
      className={styles.strip}
      aria-label={title}
      aria-hidden={placeholder ? true : undefined}
    >
      <FieldIcon name="clock" className={styles.stripIcon} />
      <div className={styles.stripText}>
        {/* A no-break space holds each line's height while loading. */}
        <p className={styles.stripTitle}>{title ?? " "}</p>
        <p className={styles.stripLine}>{line ?? " "}</p>
      </div>
      {placeholder ? (
        <span className={`${styles.scanAgain} ${styles.placeholder}`} />
      ) : (
        <Link className={styles.scanAgain} href={UPLOAD_PATH}>
          {text.scanAgain}
        </Link>
      )}
    </section>
  );
}

/** While loading: the strip's shape and a status for screen readers, nothing that moves later. */
function Loading() {
  return (
    <>
      <ArchiveStrip />
      <p className={scanStyles.visuallyHidden} role="status">
        {getContent("app/historical-review").loading}
      </p>
    </>
  );
}

/** A network or server failure: never shown as signed out or as a missing scan. */
function LoadFailed({ onRetry }: { onRetry: () => void }) {
  const text = getContent("app/historical-review").loadError;
  return (
    <main className={resultStyles.failedMain}>
      <div role="alert">
        <h1 className={resultStyles.errorHeading}>{text.message}</h1>
      </div>
      <div className={resultStyles.actions}>
        <button type="button" className={resultStyles.primary} onClick={onRetry}>
          {text.retry}
        </button>
      </div>
    </main>
  );
}

/**
 * The server would not show the scan: no active PRO plan (403 pro_required), or no such scan of
 * the person's, including one deleted after 12 months (404 not_found). A calm page in the
 * contract's own words, with the way back to History. An ended plan says so, with Get PRO again
 * switched off until billing exists (Build Plan Phase 7), as on History.
 */
export function RefusedView({ refused }: { refused: Refused }) {
  const text = getContent("app/historical-review").refused;
  const endedText = getContent("app/history").ended;
  const ended = refused.reason === "pro_required" ? refused.ended : undefined;
  return (
    <main className={resultStyles.failedMain}>
      <h1 className={resultStyles.errorHeading}>
        {ended !== undefined ? endedText.title : errorMessage(refused.reason)}
      </h1>
      {ended !== undefined ? (
        <p className={resultStyles.detailBody}>{endedLine(ended.savedUntil)}</p>
      ) : null}
      <div className={resultStyles.actions}>
        {ended !== undefined ? (
          <Link className={dashStyles.primary} href={PLANS_PATH}>
            {text.getProAgain}
          </Link>
        ) : null}
        <Link className={resultStyles.textLink} href={HISTORY_PATH}>
          {text.backToHistory}
        </Link>
      </div>
    </main>
  );
}
