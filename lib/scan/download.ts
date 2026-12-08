import * as Sentry from "@sentry/nextjs";
import { z } from "zod";
import { apiUrl } from "../api/client";
import {
  CV_DOWNLOAD_CHANGES_HEADER,
  CV_DOWNLOAD_MEDIA_TYPES,
  CV_DOWNLOAD_SKIPPED_SYMBOLS_HEADER,
  CvDownloadFormat,
  ErrorResponse,
  type ErrorCode,
} from "../api/shared";
import { errorMessage, getContent } from "../content";
import type { AutoFixPlan } from "./autofix";

/**
 * The CV download (B8, PRD Section 14, FR-16): GET /api/scan/:id/download answers the file
 * itself, so it does not go through apiRequest, which reads JSON. Every part of the answer is
 * still checked before it is used (coding-standards Section 2): the media type against the
 * contract, the file name the server chose, and both headers. Errors use the one JSON error
 * shape, like every other route.
 */

/**
 * Whether Download CV is on in the More menu for this page: any signed-in viewer on the live
 * results page, and only PRO on a saved copy (F4). Guests have no More menu.
 */
export function downloadOn(plan: AutoFixPlan, readOnly: boolean): boolean {
  return readOnly ? plan === "pro" : plan !== "none";
}

/** A file ready to save, with what the B8 Done popup says about it. */
export type CvFile = {
  blob: Blob;
  /** The server's own name, like gradea-cv-2026-12-08.pdf: the scan's date, never a name. */
  fileName: string;
  format: CvDownloadFormat;
  /** How many approved changes the file holds (x-approved-changes). */
  approvedChanges: number;
  /** Symbols the PDF font cannot draw were left out (x-skipped-symbols: 1, PDF only). */
  skippedSymbols: boolean;
};

export type DownloadResult =
  { kind: "ok"; file: CvFile } | { kind: "error"; code: ErrorCode } | { kind: "network" };

const FILE_NAME = /^gradea-cv-\d{4}-\d{2}-\d{2}\.(pdf|docx)$/;
const Count = z.string().regex(/^\d+$/).transform(Number);

/** The format of a Content-Type, read without its parameters; undefined for any other type. */
export function formatOf(contentType: string | null): CvDownloadFormat | undefined {
  const type = contentType?.split(";")[0]?.trim().toLowerCase();
  return CvDownloadFormat.options.find((format) => CV_DOWNLOAD_MEDIA_TYPES[format] === type);
}

/** The plain filename of a Content-Disposition, only when it is a name the server would send. */
export function fileNameFrom(disposition: string | null): string | undefined {
  if (disposition === null) return undefined;
  const name = /filename="?([^";]+)"?/i.exec(disposition)?.[1];
  return name !== undefined && FILE_NAME.test(name) ? name : undefined;
}

/** The answer's headers as the popup uses them; undefined when they break the contract. */
export function readFile(headers: Headers, blob: Blob): CvFile | undefined {
  const format = formatOf(headers.get("content-type"));
  const fileName = fileNameFrom(headers.get("content-disposition"));
  if (format === undefined || fileName === undefined || !fileName.endsWith(`.${format}`)) {
    return undefined;
  }
  // Always sent ("0" with none); a missing one counts as none, a malformed one is refused.
  const changesHeader = headers.get(CV_DOWNLOAD_CHANGES_HEADER);
  const changes =
    changesHeader === null ? { success: true, data: 0 } : Count.safeParse(changesHeader);
  if (!changes.success) return undefined;
  return {
    blob,
    fileName,
    format,
    approvedChanges: changes.data,
    // Only ever on a PDF: a DOCX keeps every character.
    skippedSymbols: format === "pdf" && headers.get(CV_DOWNLOAD_SKIPPED_SYMBOLS_HEADER) === "1",
  };
}

export async function downloadCv(
  scanSessionId: string,
  fetchFn: typeof fetch = fetch,
): Promise<DownloadResult> {
  let response: Response;
  let blob: Blob;
  try {
    response = await fetchFn(apiUrl(`/api/scan/${encodeURIComponent(scanSessionId)}/download`), {
      method: "GET",
      // The session cookie is httpOnly and set by the API, so it must travel with the call.
      credentials: "include",
      headers: {
        Accept: [...Object.values(CV_DOWNLOAD_MEDIA_TYPES), "application/json"].join(", "),
      },
      cache: "no-store",
    });
    blob = await response.blob();
  } catch {
    // No full answer came back (offline, CORS, a dropped connection). Nothing is logged here.
    return { kind: "network" };
  }

  if (!response.ok) {
    const error = ErrorResponse.safeParse(parseJson(await blob.text()));
    return { kind: "error", code: error.success ? error.data.code : "internal_error" };
  }
  const file = readFile(response.headers, blob);
  // A file that does not match the contract is never saved.
  return file === undefined ? { kind: "error", code: "internal_error" } : { kind: "ok", file };
}

function parseJson(text: string): unknown {
  if (text === "") return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/** What the B8 Failed popup says, and whether "Try again" can help. */
export function failureView(result: Exclude<DownloadResult, { kind: "ok" }>): {
  body: string;
  canRetry: boolean;
} {
  if (result.kind === "error") {
    switch (result.code) {
      // A past Free scan, or content past 12 months: no file can be built (FR-18).
      case "download_not_available":
      case "not_signed_in":
        return { body: errorMessage(result.code), canRetry: false };
      case "rate_limited":
        return { body: errorMessage(result.code), canRetry: true };
    }
  }
  return { body: getContent("app/download").failed.body, canRetry: true };
}

/**
 * The B8 notes ask for the real error in Sentry. Answers the page expects (any 4xx) are not
 * sent, as with every API error (lib/observability/sentry.ts); a server error, a dropped
 * connection or a file that breaks the contract is, by its reason name only.
 */
export function reportDownloadFailure(result: Exclude<DownloadResult, { kind: "ok" }>): void {
  const reason = result.kind === "network" ? "network" : result.code;
  if (reason !== "network" && reason !== "internal_error") return;
  Sentry.captureMessage("CV download failed", { level: "warning", tags: { reason } });
}

/** Saves the file under the server's name through a link to it, as a download. */
export function saveFile(url: string, fileName: string): void {
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.hidden = true;
  document.body.append(link);
  link.click();
  link.remove();
}
