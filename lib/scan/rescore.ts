import { fillPlaceholders, getContent } from "../content";
import { apiRequest, type ApiResult } from "../api/client";
import { ScanUploadResponse, type CareerLevel } from "../api/shared";
import { checkJobDescription, rescanCv, uploadCv, type ScanType } from "./upload";

// The results top bar (Build Plan Phase 3, PRD FR-28): the General / Job-specific switch and the
// B6 Re-score popup. Scanning the same mode again needs a new file (B6 dev notes); moving to the
// other mode can scan the CV from these results again, sent by its scan_session_id.

/**
 * What a tap on the top bar switch does: open the B6 popup on that mode, or nothing. It never
 * scans: every scan counts toward the Free limit (SRS Section 7), so it starts only from the
 * popup's "Scan my CV". With the popup open, the switch and the popup's own switch are one.
 */
export function switchAction(input: {
  option: ScanType;
  pageType: ScanType;
  popupMode: ScanType | undefined;
}): { kind: "none" } | { kind: "open"; mode: ScanType } {
  const current = input.popupMode ?? input.pageType;
  return input.option === current ? { kind: "none" } : { kind: "open", mode: input.option };
}

/**
 * "Scan my CV" in the popup: the new file when one was chosen, otherwise the CV from these results
 * by its scan_session_id. One request either way.
 */
export function sendRescore(
  scanSessionId: string,
  file: (Blob & { name: string }) | undefined,
  fields: { careerLevel?: CareerLevel; jobDescription?: string },
  fetchFn?: typeof fetch,
): Promise<ApiResult<ScanUploadResponse>> {
  return file === undefined
    ? rescanCv(scanSessionId, fields, fetchFn)
    : uploadCv(file, fields, fetchFn);
}

/**
 * "Re-score my working copy" (PRO, PRD FR-39): the scan from these results as it is with its
 * approved changes, with no file. Sent to the mode's own endpoint: on Job-specific a typed job
 * description goes with it, and with none the server uses the one kept with a Job-specific scan.
 * One scan like any other, so the limits and the processing screen are the same.
 */
export function rescoreWorkingCopy(
  scanSessionId: string,
  mode: ScanType,
  fields: { careerLevel?: CareerLevel; jobDescription?: string },
  fetchFn?: typeof fetch,
): Promise<ApiResult<ScanUploadResponse>> {
  const form = new FormData();
  form.append("scan_session_id", scanSessionId);
  form.append("use_working_copy", "true");
  if (fields.careerLevel !== undefined) form.append("career_level", fields.careerLevel);
  if (mode === "smart_target" && fields.jobDescription !== undefined) {
    form.append("job_description", fields.jobDescription);
  }
  return apiRequest({
    method: "POST",
    path: mode === "general" ? "/api/scan/general" : "/api/scan/smart-target",
    form,
    response: ScanUploadResponse,
    fetchFn,
  });
}

/** Why "Scan my CV" is off, if it is: no CV for a re-score, or no job description. */
export type RescoreCheck =
  { kind: "ready" } | { kind: "blocked"; reason: "file" | "jobDescription" };

/**
 * The button's state for the popup's mode. As on A1, an empty job description turns the button
 * off; a too short or too long one is shown when the button is pressed, with A1's wording.
 */
export function rescoreCheck(input: {
  pageType: ScanType;
  mode: ScanType;
  hasFile: boolean;
  jobText: string;
  /** Re-scoring the working copy: no file needed. */
  workingCopy?: boolean;
}): RescoreCheck {
  const workingCopy = input.workingCopy === true;
  if (!workingCopy && input.mode === input.pageType && !input.hasFile) {
    return { kind: "blocked", reason: "file" };
  }
  // A working copy of a Job-specific scan keeps its job description, so the box may be empty.
  if (workingCopy && input.pageType === "smart_target" && input.mode === "smart_target") {
    return { kind: "ready" };
  }
  if (input.mode === "smart_target") {
    const checked = checkJobDescription(input.jobText);
    if (checked.kind === "problem" && checked.code === "job_description_required") {
      return { kind: "blocked", reason: "jobDescription" };
    }
  }
  return { kind: "ready" };
}

/** The mode's own name, "General" or "Job-specific", as on the A1 switch. */
export function scanTypeName(scanType: ScanType): string {
  const text = getContent("app/upload").modeSwitch;
  return scanType === "general" ? text.general : text.jobSpecific;
}

/**
 * "Current score: 74", or "Current score: 74 (General)" once the popup is on the other mode, so
 * the chip names the score being compared (B6 dev notes, frame 2).
 */
export function currentScoreLabel(score: string, pageType: ScanType, mode: ScanType): string {
  const text = getContent("app/rescore").popup.currentScore;
  return mode === pageType
    ? fillPlaceholders(text.same, { score })
    : fillPlaceholders(text.other, { score, mode: scanTypeName(pageType) });
}
