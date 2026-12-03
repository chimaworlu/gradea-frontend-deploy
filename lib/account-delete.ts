import { apiRequest, apiUrl, type ApiResult } from "./api/client";
import {
  AccountDeleteRequest,
  AccountDeleteResponse,
  GOOGLE_FRONTEND_PATHS,
  type AuthUser,
} from "./api/shared";
import { errorMessage, getContent } from "./content";
import { clearAllScanFileInfo } from "./scan/scan-file-info";
import { clearWaitingScan } from "./scan/waiting-scan";

// F8 Delete account (PRD FR-47, Build Plan Phase 5): the rules behind the popup, kept apart from
// the screen so they can be tested without a browser. The server stays the judge of every check.

/** The word to type, exactly as the contract has it: capital letters, nothing trimmed. */
export const DELETE_WORD = AccountDeleteRequest.shape.confirm.value;

/** Where the person goes once the account is gone: the signed-out home page. */
export const HOME_PATH = "/";

export function confirmMatches(typed: string): boolean {
  return typed === DELETE_WORD;
}

export type SignInMethod = AuthUser["sign_in_method"];

/** PRO sees the line about the plan ending; Free does not (F8 "PRO user"). */
export function showsPlanLine(user: AuthUser): boolean {
  return user.subscription_status === "pro";
}

export type DeleteReadiness = {
  method: SignInMethod;
  typed: string;
  password: string;
  googleConfirmed: boolean;
  busy: boolean;
};

/**
 * The red button works only when DELETE is typed exactly and the person has re-confirmed: their
 * password (email sign-in) or a trip to Google (Google only). Never while a request runs.
 */
export function canDelete(state: DeleteReadiness): boolean {
  if (state.busy || !confirmMatches(state.typed)) return false;
  return state.method === "email" ? state.password !== "" : state.googleConfirmed;
}

/** The body: DELETE, plus the password for email sign-in. Never trimmed, never logged. */
export function deleteBody(method: SignInMethod, password: string): AccountDeleteRequest {
  return method === "email" ? { confirm: DELETE_WORD, password } : { confirm: DELETE_WORD };
}

/**
 * DELETE /api/account. On success the server erases everything, cancels any renewal, clears the
 * session cookie and sends the final email (SRS Section 4).
 */
export function deleteAccount(
  body: AccountDeleteRequest,
  fetchFn?: typeof fetch,
): Promise<ApiResult<AccountDeleteResponse>> {
  return apiRequest({
    method: "DELETE",
    path: "/api/account",
    body,
    response: AccountDeleteResponse,
    fetchFn,
  });
}

export type DeleteOutcome =
  | { kind: "deleted" }
  | { kind: "signedOut" }
  /** Wrong password: shown under the password field. No lockout details (F8 dev notes). */
  | { kind: "passwordWrong"; message: string }
  /** The Google confirmation is missing or older than the server allows: confirm again. */
  | { kind: "googleExpired"; message: string }
  | { kind: "failed"; message: string };

export function deleteOutcome(result: ApiResult<AccountDeleteResponse>): DeleteOutcome {
  if (result.kind === "ok") return { kind: "deleted" };
  if (result.kind === "network")
    return { kind: "failed", message: getContent("shared/errors").network };
  switch (result.code) {
    case "not_signed_in":
      return { kind: "signedOut" };
    case "password_wrong":
      return { kind: "passwordWrong", message: errorMessage("password_wrong") };
    case "google_reauth_required":
      return { kind: "googleExpired", message: errorMessage("google_reauth_required") };
    default:
      return { kind: "failed", message: errorMessage(result.code) };
  }
}

// ---- Confirm with Google ---------------------------------------------------------------------

/** "Confirm with Google": a full page visit to the API, never a fetch. */
export function googleReauthUrl(): string {
  return apiUrl("/api/auth/google/reauth");
}

/** The query name and values the API sends back to /profile (GOOGLE_FRONTEND_PATHS). */
export const GOOGLE_CONFIRM_PARAM = "google_confirm";

export type GoogleReturn = "done" | "failed" | "cancelled";

const RETURN_VALUES: readonly GoogleReturn[] = [
  GOOGLE_FRONTEND_PATHS.reauthConfirmed,
  GOOGLE_FRONTEND_PATHS.reauthFailed,
  GOOGLE_FRONTEND_PATHS.reauthCancelled,
].flatMap((path) => {
  const value = new URLSearchParams(path.split("?")[1]).get(GOOGLE_CONFIRM_PARAM);
  return value === "done" || value === "failed" || value === "cancelled" ? [value] : [];
});

/** The Google result in the address, if it is one the contract defines. */
export function googleReturn(search: string): GoogleReturn | undefined {
  const value = new URLSearchParams(search).get(GOOGLE_CONFIRM_PARAM);
  return RETURN_VALUES.find((known) => known === value);
}

/** The address with the Google result taken out, so a reload does not reopen the popup. */
export function withoutGoogleReturn(pathname: string, search: string, hash = ""): string {
  const params = new URLSearchParams(search);
  params.delete(GOOGLE_CONFIRM_PARAM);
  const rest = params.toString();
  return `${pathname}${rest === "" ? "" : `?${rest}`}${hash}`;
}

/** The popup's Google state after coming back: confirmed, or a line saying why not. */
export function googleStateFor(result: GoogleReturn): { confirmed: boolean; message?: string } {
  const text = getContent("app/delete-account").google;
  if (result === "done") return { confirmed: true };
  return { confirmed: false, message: result === "failed" ? text.failed : text.cancelled };
}

// ---- After deleting --------------------------------------------------------------------------

/**
 * After a successful delete: forget what this tab kept for the person (the waiting scan and the
 * file lines, the only things the app keeps in the browser), then a full page load of the
 * signed-out home page, so no state of the old session survives. The cookie is the server's.
 */
export function finishDeletion(go: (path: string) => void, storage?: Storage): void {
  clearWaitingScan(storage);
  clearAllScanFileInfo(storage);
  go(HOME_PATH);
}
