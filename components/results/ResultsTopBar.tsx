"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import type { UsageResponse } from "../../lib/api/shared";
import { getContent } from "../../lib/content";
import { resultsFeedbackPage } from "../../lib/feedback";
import { saveScanFileInfo } from "../../lib/scan/scan-file-info";
import { rememberScanType } from "../../lib/scan/scan-type";
import { autoFixPlan } from "../../lib/scan/autofix";
import { switchAction } from "../../lib/scan/rescore";
import type { ScanType, Viewer } from "../../lib/scan/upload";
import { fetchUsage } from "../../lib/scan/usage";
import { AppTopBar } from "../app/AppTopBar";
import { LimitPopup } from "../scan/LimitPopup";
import uploadStyles from "../scan/upload.module.css";
import { PAUSE_REASON_ID } from "./FairUsePause";
import pauseStyles from "./fair-use.module.css";
import { FeedbackPopup } from "./FeedbackPopup";
import { useCvDownload } from "./Download";
import { GetProPopup, TopBarGetPro } from "./GetPro";
import { MoreMenu } from "./MoreMenu";
import { RescorePopup, type RescoreStarted } from "./RescorePopup";
import styles from "./rescore.module.css";

/**
 * The results top bar (B3 and C1): the General / Job-specific switch after the logo and Re-score
 * before the avatar (Build Plan Phase 3, PRD FR-28). Tapping the other mode opens the B6 popup on
 * it, and nothing is scanned until its "Scan my CV": a scan counts toward the Free limit (SRS
 * Section 7). With no file chosen, the popup scans the CV from these results by its
 * scan_session_id. Each scan is new and goes through the processing screen. The session comes
 * from the page, which asks once on load (AGENTS.md section 5), and the usage is asked once, the
 * first time it is needed.
 */
export function ResultsTopBar({
  scanSessionId,
  scanType,
  viewer,
  score,
  workingCopyAvailable = false,
  usage: pageUsage,
  paused = false,
  onPaused = () => undefined,
  onActionDone = () => undefined,
}: {
  scanSessionId: string;
  scanType: ScanType;
  /** The session, asked once by the page; undefined while it loads. */
  viewer: Viewer | undefined;
  /** The score as the page shows it, for the popup's chip. */
  score: string;
  /** PRO with an approved change: the popup offers "Or re-score my working copy". */
  workingCopyAvailable?: boolean;
  /** The usage the page already asked for (PRO), so it is not asked again here. */
  usage?: UsageResponse;
  /** The PRO fair-use pause (D2): Re-score is off, and a refused scan starts the pause. */
  paused?: boolean;
  onPaused?: (until: string) => void;
  /** After each Re-score request, so the page reads the usage again. */
  onActionDone?: () => void;
}) {
  const text = getContent("app/rescore").topBar;
  const upload = getContent("app/upload");
  const router = useRouter();
  const [usage, setUsage] = useState<UsageResponse | undefined>(undefined);
  const [popupMode, setPopupMode] = useState<ScanType | undefined>(undefined);
  const [limit, setLimit] = useState<{ resetAt: string; scanType: ScanType } | undefined>(
    undefined,
  );
  const usageAsked = useRef(false);
  // The button that opened a popup, so closing it puts focus back there. Kept here, not read
  // from the page's focus, because a click does not focus a button in every browser.
  const opener = useRef<HTMLButtonElement | null>(null);
  const moreButton = useRef<HTMLButtonElement | null>(null);
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // B7 opened from Get PRO: the button, to hang B7 under it and to give focus back to.
  const [getProFrom, setGetProFrom] = useState<HTMLButtonElement | undefined>(undefined);
  // B8: the CV of the scan on this page, Free and PRO (PRD Section 14).
  const download = useCvDownload(scanSessionId, moreButton);

  function closePopups() {
    setPopupMode(undefined);
    setLimit(undefined);
    opener.current?.focus();
  }

  /** The usage, asked once. A failure leaves it unknown: the server still checks the limit. */
  async function knownUsage(): Promise<UsageResponse | undefined> {
    if (pageUsage !== undefined) return pageUsage;
    if (usage !== undefined || usageAsked.current) return usage;
    usageAsked.current = true;
    const answer = await fetchUsage();
    if (answer.kind !== "ok") return undefined;
    setUsage(answer.data);
    return answer.data;
  }

  /**
   * Opens B6 on a mode, or the A1 limit popup instead when a Free user has none of that mode's
   * scans left this month (B6 dev notes).
   */
  async function openOn(mode: ScanType) {
    const known = await knownUsage();
    const left =
      known === undefined ? null : known[mode === "general" ? "general" : "job_specific"];
    if (known !== undefined && left !== null && left.remaining === 0) {
      setPopupMode(undefined);
      setLimit({ resetAt: known.reset_at, scanType: mode });
      return;
    }
    setPopupMode(mode);
  }

  function started({ path, scanSessionId: newId, scanType: newType, file }: RescoreStarted) {
    rememberScanType(newId, newType);
    // The name and size only, for the line on the processing screen (lib/scan/scan-file-info).
    if (file !== undefined) saveScanFileInfo(newId, { name: file.name, size: file.size });
    router.push(path);
  }

  function onSwitch(option: ScanType) {
    const action = switchAction({ option, pageType: scanType, popupMode });
    if (action.kind === "open") void openOn(action.mode);
  }

  const signedIn = viewer?.kind === "signedIn";
  // While the popup is open the switch shows its mode; Cancel puts back the page's own.
  const shownMode = popupMode ?? scanType;

  const modeSwitch = signedIn ? (
    <div className={styles.modeSwitch} role="group" aria-label={text.modeSwitchLabel}>
      {(["general", "smart_target"] as const).map((option) => (
        <button
          key={option}
          type="button"
          className={`${uploadStyles.switchOption} ${styles.modeOption} ${shownMode === option ? uploadStyles.switchSelected : ""}`}
          aria-pressed={shownMode === option}
          onClick={(event) => {
            if (popupMode === undefined) opener.current = event.currentTarget;
            onSwitch(option);
          }}
        >
          <span>
            {option === "general" ? upload.modeSwitch.general : upload.modeSwitch.jobSpecific}
          </span>
        </button>
      ))}
    </div>
  ) : null;

  // While paused (D2), Re-score starts nothing: off, with the banner's line as its reason.
  const rescore = signedIn ? (
    <button
      type="button"
      className={`${uploadStyles.switchOption} ${styles.rescore} ${popupMode !== undefined ? uploadStyles.switchSelected : ""} ${paused ? pauseStyles.paused : ""}`}
      aria-disabled={paused ? true : undefined}
      aria-describedby={paused ? PAUSE_REASON_ID : undefined}
      onClick={(event) => {
        if (paused) return;
        opener.current = event.currentTarget;
        void openOn(scanType);
      }}
    >
      <span>{text.rescore}</span>
    </button>
  ) : null;

  const plan = autoFixPlan(viewer);
  // Free only (B7 frames): navy Get PRO after Re-score opens B7. PRO never sees it, and saved
  // copies from History have their own top bar without it.
  const getPro = (
    <TopBarGetPro plan={plan} open={getProFrom !== undefined} onOpen={setGetProFrom} />
  );

  // Re-score, then Get PRO for Free or the PRO chip for PRO (B6 PRO frames), then "..." before
  // the avatar, as in the B7 and B8 top bars.
  const accountSide = signedIn ? (
    <>
      {rescore}
      {getPro}
      {plan === "pro" ? <span className={styles.proChip}>{text.pro}</span> : null}
      <MoreMenu
        button={moreButton}
        onFeedback={() => setFeedbackOpen(true)}
        onDownload={download.start}
        onGetPro={plan === "free" ? setGetProFrom : undefined}
      />
    </>
  ) : null;

  return (
    <>
      <AppTopBar
        viewer={viewer}
        afterLogo={modeSwitch}
        beforeAccount={accountSide}
        proTag={plan === "pro"}
      />
      {popupMode !== undefined && viewer?.kind === "signedIn" ? (
        <RescorePopup
          pageType={scanType}
          scanSessionId={scanSessionId}
          score={score}
          mode={popupMode}
          onModeChange={(mode) => void openOn(mode)}
          careerLevel={viewer.user.career_level}
          usage={usage}
          onClose={closePopups}
          onStarted={started}
          workingCopyAvailable={workingCopyAvailable}
          paused={paused}
          onSettled={onActionDone}
          onPaused={(until) => {
            closePopups();
            onPaused(until);
          }}
          onLimit={(resetAt, limitedType) => {
            setPopupMode(undefined);
            setLimit({ resetAt, scanType: limitedType });
          }}
        />
      ) : null}
      {limit !== undefined ? (
        <LimitPopup resetAt={limit.resetAt} scanType={limit.scanType} onClose={closePopups} />
      ) : null}
      {download.popup}
      {getProFrom !== undefined ? (
        <GetProPopup
          anchor={getProFrom}
          onClose={() => {
            setGetProFrom(undefined);
            getProFrom.focus();
          }}
        />
      ) : null}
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
